//! Cross-platform `ffmpeg` PATH detection and split-track video/audio muxing.

use serde::Serialize;
use std::{
    env,
    ffi::OsString,
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

const MAX_STDERR_BYTES: u64 = 64 * 1024;
const POLL_INTERVAL: Duration = Duration::from_millis(25);
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FfmpegStatus {
    pub available: bool,
    pub version: Option<String>,
    pub path: Option<String>,
    pub install_hint: &'static str,
}

pub fn install_hint() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "winget install Gyan.FFmpeg"
    }
    #[cfg(target_os = "macos")]
    {
        "brew install ffmpeg"
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        "sudo apt install ffmpeg"
    }
}

pub fn parse_ffmpeg_version(stdout: &str) -> Option<String> {
    let first_line = stdout.lines().map(str::trim).find(|line| !line.is_empty())?;
    let rest = first_line.strip_prefix("ffmpeg version ")?;
    rest.split_whitespace()
        .next()
        .filter(|tok| !tok.is_empty())
        .map(str::to_string)
}

pub fn find_ffmpeg() -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    let binary_name = if cfg!(windows) {
        "ffmpeg.exe"
    } else {
        "ffmpeg"
    };
    for dir in env::split_paths(&path_var) {
        if dir.as_os_str().is_empty() {
            continue;
        }
        let candidate = dir.join(binary_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn configure_no_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

pub fn detect_ffmpeg() -> FfmpegStatus {
    let hint = install_hint();
    let Some(path) = find_ffmpeg() else {
        return FfmpegStatus {
            available: false,
            version: None,
            path: None,
            install_hint: hint,
        };
    };

    let mut cmd = Command::new(&path);
    cmd.arg("-version")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    configure_no_window(&mut cmd);

    let Ok(output) = cmd.output() else {
        return FfmpegStatus {
            available: false,
            version: None,
            path: None,
            install_hint: hint,
        };
    };

    if !output.status.success() {
        return FfmpegStatus {
            available: false,
            version: None,
            path: None,
            install_hint: hint,
        };
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let version = parse_ffmpeg_version(&stdout);
    FfmpegStatus {
        available: true,
        version,
        path: Some(path.to_string_lossy().into_owned()),
        install_hint: hint,
    }
}

pub fn build_mux_args(
    video_path: &Path,
    audio_path: &Path,
    output_path: &Path,
) -> Vec<OsString> {
    vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-y".into(),
        "-i".into(),
        video_path.as_os_str().to_os_string(),
        "-i".into(),
        audio_path.as_os_str().to_os_string(),
        "-c".into(),
        "copy".into(),
        "-movflags".into(),
        "+faststart".into(),
        output_path.as_os_str().to_os_string(),
    ]
}

enum FfmpegRunError {
    TimedOut(String),
    Failed(String),
}

fn run_ffmpeg(
    ffmpeg_path: &Path,
    args: &[OsString],
    output_path: &Path,
    timeout: Duration,
    op_label: &str,
) -> Result<(), FfmpegRunError> {
    let mut cmd = Command::new(ffmpeg_path);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    configure_no_window(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| FfmpegRunError::Failed(format!("failed to spawn ffmpeg: {e}")))?;

    let stderr_handle = child.stderr.take().map(|stderr| {
        thread::spawn(move || {
            let mut buf = Vec::new();
            let _ = stderr.take(MAX_STDERR_BYTES).read_to_end(&mut buf);
            String::from_utf8_lossy(&buf).trim().to_string()
        })
    });

    let deadline = Instant::now() + timeout;
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    if let Some(handle) = stderr_handle {
                        let _ = handle.join();
                    }
                    let _ = fs::remove_file(output_path);
                    return Err(FfmpegRunError::TimedOut(format!(
                        "ffmpeg {op_label} timed out"
                    )));
                }
                thread::sleep(POLL_INTERVAL);
            }
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                if let Some(handle) = stderr_handle {
                    let _ = handle.join();
                }
                let _ = fs::remove_file(output_path);
                return Err(FfmpegRunError::Failed(format!(
                    "failed waiting for ffmpeg: {e}"
                )));
            }
        }
    };

    let stderr_text = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if !status.success() {
        let _ = fs::remove_file(output_path);
        return if stderr_text.is_empty() {
            Err(FfmpegRunError::Failed(format!(
                "ffmpeg {op_label} failed with status {status}"
            )))
        } else {
            Err(FfmpegRunError::Failed(format!(
                "ffmpeg {op_label} failed: {stderr_text}"
            )))
        };
    }

    let valid_output = fs::metadata(output_path)
        .map(|m| m.is_file() && m.len() > 0)
        .unwrap_or(false);
    if !valid_output {
        let _ = fs::remove_file(output_path);
        return Err(FfmpegRunError::Failed(
            "ffmpeg produced empty output".to_string(),
        ));
    }

    Ok(())
}

pub fn mux_video_audio(
    video_path: &Path,
    audio_path: &Path,
    output_path: &Path,
    timeout: Duration,
) -> Result<(), String> {
    if !video_path.is_file() {
        return Err("video input file is missing".to_string());
    }
    if !audio_path.is_file() {
        return Err("audio input file is missing".to_string());
    }

    let ffmpeg_path = find_ffmpeg().ok_or_else(|| "ffmpeg_missing".to_string())?;
    let args = build_mux_args(video_path, audio_path, output_path);
    run_ffmpeg(&ffmpeg_path, &args, output_path, timeout, "mux").map_err(|err| match err {
        FfmpegRunError::TimedOut(msg) | FfmpegRunError::Failed(msg) => msg,
    })
}

pub fn build_remux_mp4_args(
    input_path: &Path,
    output_path: &Path,
    copy_all: bool,
) -> Vec<OsString> {
    let mut args = vec![
        OsString::from("-hide_banner"),
        OsString::from("-loglevel"),
        OsString::from("error"),
        OsString::from("-y"),
        OsString::from("-i"),
        input_path.as_os_str().to_os_string(),
    ];
    if copy_all {
        args.push("-c".into());
        args.push("copy".into());
    } else {
        args.push("-c:v".into());
        args.push("copy".into());
        args.push("-c:a".into());
        args.push("aac".into());
        args.push("-b:a".into());
        args.push("128k".into());
    }
    args.push("-movflags".into());
    args.push("+faststart".into());
    args.push("-f".into());
    args.push("mp4".into());
    args.push(output_path.as_os_str().to_os_string());
    args
}

pub fn remux_to_mp4(
    input_path: &Path,
    output_path: &Path,
    timeout: Duration,
) -> Result<(), String> {
    if !input_path.is_file() {
        return Err("recording input file is missing".to_string());
    }
    let ffmpeg_path = find_ffmpeg().ok_or_else(|| "ffmpeg_missing".to_string())?;

    let primary_args = build_remux_mp4_args(input_path, output_path, false);
    match run_ffmpeg(&ffmpeg_path, &primary_args, output_path, timeout, "remux") {
        Ok(()) => Ok(()),
        Err(FfmpegRunError::TimedOut(msg)) => Err(msg),
        Err(FfmpegRunError::Failed(_)) => {
            let fallback_args = build_remux_mp4_args(input_path, output_path, true);
            run_ffmpeg(&ffmpeg_path, &fallback_args, output_path, timeout, "remux").map_err(
                |err| match err {
                    FfmpegRunError::TimedOut(msg) | FfmpegRunError::Failed(msg) => msg,
                },
            )
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn parses_ffmpeg_version_line() {
        let banner = "ffmpeg version 7.1-essentials_build-www.gyan.dev Copyright (c) 2000-2024 the FFmpeg developers\nbuilt with gcc";
        assert_eq!(
            parse_ffmpeg_version(banner),
            Some("7.1-essentials_build-www.gyan.dev".to_string())
        );
        assert_eq!(parse_ffmpeg_version("not ffmpeg at all"), None);
        assert_eq!(parse_ffmpeg_version(""), None);
        assert_eq!(parse_ffmpeg_version("ffmpeg version   "), None);
    }

    #[test]
    fn build_mux_args_uses_stream_copy_and_faststart() {
        let video = Path::new("/tmp/in video.part");
        let audio = Path::new("/tmp/in audio.audio.part");
        let output = Path::new("/tmp/out file.part.mp4");

        let args: Vec<OsString> = build_mux_args(video, audio, output);
        let expected: Vec<OsString> = vec![
            "-hide_banner".into(),
            "-loglevel".into(),
            "error".into(),
            "-y".into(),
            "-i".into(),
            video.as_os_str().to_os_string(),
            "-i".into(),
            audio.as_os_str().to_os_string(),
            "-c".into(),
            "copy".into(),
            "-movflags".into(),
            "+faststart".into(),
            output.as_os_str().to_os_string(),
        ];
        assert_eq!(args, expected);
        for token in &args {
            let s = token.to_string_lossy();
            assert!(!matches!(
                s.as_ref(),
                "cmd" | "cmd.exe" | "/c" | "sh" | "bash" | "powershell" | "pwsh" | "-Command"
            ));
        }
    }

    #[test]
    fn install_hint_matches_target_os() {
        let hint = install_hint();
        assert!(!hint.is_empty());
        if cfg!(target_os = "windows") {
            assert_eq!(hint, "winget install Gyan.FFmpeg");
        } else if cfg!(target_os = "macos") {
            assert_eq!(hint, "brew install ffmpeg");
        } else {
            assert_eq!(hint, "sudo apt install ffmpeg");
        }
    }

    #[test]
    fn mux_video_audio_rejects_missing_inputs_cleanly() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let base = std::env::temp_dir().join(format!(
            "rocket-ffmpeg-missing-{}-{nanos}",
            std::process::id()
        ));
        let video = base.join("missing-v.part");
        let audio = base.join("missing-a.audio.part");
        let output = base.join("out.part.mp4");

        let err = mux_video_audio(&video, &audio, &output, Duration::from_secs(5))
            .expect_err("missing inputs must fail");
        assert!(!err.is_empty());
        assert!(!output.exists());
    }

    #[test]
    fn build_remux_mp4_args_has_no_shell_tokens() {
        let input = Path::new("/tmp/call-1-100-0.webm");
        let output = Path::new("/tmp/call-1-100-0.part.mp4");

        for copy_all in [false, true] {
            let args = build_remux_mp4_args(input, output, copy_all);
            assert!(args.contains(&OsString::from("-i")));
            assert!(args.contains(&input.as_os_str().to_os_string()));
            assert!(args.contains(&OsString::from("-movflags")));
            assert!(args.contains(&OsString::from("+faststart")));
            assert_eq!(args.last(), Some(&output.as_os_str().to_os_string()));
            if copy_all {
                assert!(args.contains(&OsString::from("-c")));
                assert!(args.contains(&OsString::from("copy")));
            } else {
                assert!(args.contains(&OsString::from("-c:v")));
                assert!(args.contains(&OsString::from("-c:a")));
                assert!(args.contains(&OsString::from("aac")));
            }
            for token in &args {
                let s = token.to_string_lossy();
                assert!(!matches!(
                    s.as_ref(),
                    "cmd" | "cmd.exe" | "/c" | "sh" | "bash" | "powershell" | "pwsh" | "-Command" | "|" | ";" | "&&"
                ));
            }
        }
    }
}
