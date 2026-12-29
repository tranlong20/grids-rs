{
  // WebRTC Call Recorder overlay with mandatory participant-consent dialog.
  // Runs block-scoped inside the single shared IIFE after 16-phase2-features.js and before 99-bootstrap.js.

  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const MAX_RAW_CHUNK_BYTES = 1572864; // 1.5 MiB (divisible by 3 -> strictly < 2 MiB decoded cap)
  const TIMESLICE_MS = 2000;
  const MAX_PEER_CHARS = 64;

  const VIDEO_MIME_CANDIDATES = [
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];

  const AUDIO_MIME_CANDIDATES = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];

  const RECORDER_CSS = `
.rk-call-pill {
  position: fixed;
  left: 18px;
  bottom: 18px;
  z-index: 2147483645;
  min-width: 220px;
  max-width: min(380px, calc(100vw - 36px));
  padding: 9px 12px;
  border-radius: 999px;
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.22));
  background: var(--rk-glass-strong, rgba(18, 20, 26, 0.92));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 18px 46px rgba(0, 0, 0, 0.58));
  backdrop-filter: var(--rk-blur, blur(24px) saturate(170%));
  -webkit-backdrop-filter: var(--rk-blur, blur(24px) saturate(170%));
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  font-size: calc(12.5px * var(--rk-scale, 1));
  display: flex;
  align-items: center;
  gap: 10px;
}
.rk-call-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--rk-muted, #8e95a2);
  flex: none;
}
.rk-call-dot-live {
  background: var(--rk-danger, #ff4d5e);
  box-shadow: 0 0 0 3px rgba(255, 77, 94, 0.26);
  animation: rk-rec-pulse 1.25s ease-in-out infinite;
}
@keyframes rk-rec-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
.rk-call-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.rk-call-kind {
  font-size: calc(10.5px * var(--rk-scale, 1));
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.1));
  color: var(--rk-ink-2, #d1d5db);
}
.rk-call-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.rk-call-btn {
  appearance: none;
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.18));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  font-size: calc(11.5px * var(--rk-scale, 1));
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.rk-call-btn:hover:not(:disabled) {
  border-color: var(--rk-accent, #F99131);
}
.rk-call-btn-rec {
  background: var(--rk-danger, #e5484d);
  border-color: transparent;
  color: #ffffff;
}
.rk-call-btn-save {
  background: var(--rk-accent, #F99131);
  border-color: transparent;
  color: #0f0f12;
}
.rk-call-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.rk-call-modal {
  width: min(420px, calc(100vw - 32px));
  padding: 20px;
  border-radius: var(--rk-radius-popover, 22px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.22));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.96));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 24px 64px rgba(0, 0, 0, 0.65));
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rk-call-modal h3 {
  margin: 0;
  font-size: calc(15.5px * var(--rk-scale, 1));
  font-weight: 700;
}
.rk-call-modal p {
  margin: 0;
  font-size: calc(13px * var(--rk-scale, 1));
  line-height: 1.5;
  color: var(--rk-ink-2, #c5cbd6);
}
.rk-call-peer-note {
  padding: 8px 11px;
  border-radius: 12px;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  font-size: calc(12px * var(--rk-scale, 1));
  color: var(--rk-muted, #9aa1ad);
}
.rk-call-modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}
`.trim();

  const pickRecorderMimeType = (kind, isTypeSupportedFn) => {
    let checker = isTypeSupportedFn;
    if (typeof checker !== 'function') {
      if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
        checker = (mime) => {
          try {
            return !!MediaRecorder.isTypeSupported(mime);
          } catch {
            return false;
          }
        };
      } else {
        return null;
      }
    }
    const candidates = kind === 'audio' ? AUDIO_MIME_CANDIDATES : VIDEO_MIME_CANDIDATES;
    for (let i = 0; i < candidates.length; i += 1) {
      try {
        if (checker(candidates[i])) return candidates[i];
      } catch {
        // Continue trying fallback mime types.
      }
    }
    return null;
  };

  const uint8ToBase64 = (input) => {
    if (!input) return '';
    let bytes;
    if (input instanceof Uint8Array) {
      bytes = input;
    } else if (input instanceof ArrayBuffer) {
      bytes = new Uint8Array(input);
    } else if (ArrayBuffer.isView(input)) {
      bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    } else {
      return '';
    }

    const len = bytes.length;
    if (len === 0) return '';

    const CHUNK_BYTES = 12288; // divisible by 3 so internal boundaries never emit '=' padding
    const parts = [];
    for (let start = 0; start < len; start += CHUNK_BYTES) {
      const end = Math.min(start + CHUNK_BYTES, len);
      let chunkStr = '';
      let i = start;
      for (; i + 2 < end; i += 3) {
        const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
        chunkStr += B64_CHARS[(n >> 18) & 63]
          + B64_CHARS[(n >> 12) & 63]
          + B64_CHARS[(n >> 6) & 63]
          + B64_CHARS[n & 63];
      }
      const rem = end - i;
      if (rem === 1) {
        const n = bytes[i] << 16;
        chunkStr += B64_CHARS[(n >> 18) & 63] + B64_CHARS[(n >> 12) & 63] + '==';
      } else if (rem === 2) {
        const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
        chunkStr += B64_CHARS[(n >> 18) & 63]
          + B64_CHARS[(n >> 12) & 63]
          + B64_CHARS[(n >> 6) & 63]
          + '=';
      }
      parts.push(chunkStr);
    }
    return parts.join('');
  };

  const splitChunkSlices = (input, maxSliceBytes = MAX_RAW_CHUNK_BYTES) => {
    if (!input) return [];
    const bytes = input instanceof Uint8Array
      ? input
      : (input instanceof ArrayBuffer ? new Uint8Array(input) : null);
    if (!bytes || bytes.byteLength === 0) return [];
    const limit = Number.isFinite(maxSliceBytes) && maxSliceBytes > 0
      ? Math.floor(maxSliceBytes)
      : MAX_RAW_CHUNK_BYTES;
    if (bytes.byteLength <= limit) return [bytes];
    const out = [];
    for (let offset = 0; offset < bytes.byteLength; offset += limit) {
      out.push(bytes.subarray(offset, Math.min(offset + limit, bytes.byteLength)));
    }
    return out;
  };

  const detectCallKind = (tracks) => {
    if (!tracks || typeof tracks.length !== 'number') return 'audio';
    for (let i = 0; i < tracks.length; i += 1) {
      const t = tracks[i];
      if (t && t.kind === 'video' && t.readyState !== 'ended') {
        return 'video';
      }
    }
    return 'audio';
  };

  const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

  const formatDuration = (secs) => {
    const raw = Number(secs);
    const total = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
    return `${pad2(m)}:${pad2(s)}`;
  };

  const sanitizePeerLabel = (raw) => {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^@/, '')
      .replace(/[^A-Za-z0-9_.\- ]/g, '')
      .replace(/\.\./g, '')
      .trim()
      .slice(0, MAX_PEER_CHARS);
    return cleaned || 'Instagram Call';
  };

  const detectCurrentPeer = () => {
    try {
      const path = String(location?.pathname || '');
      const m = /^\/direct\/t\/([^/?#\s]+)/i.exec(path);
      if (m && m[1]) {
        const mapped = window.__RocketStealth?.getDmThreadUser?.(m[1]);
        if (mapped) return sanitizePeerLabel(mapped);
      }
    } catch {
      // Fall back to default label.
    }
    return 'Instagram Call';
  };

  const liveTracks = new Set();
  const observedPcs = new WeakSet();
  const observedTracks = new WeakSet();

  let pillEl = null;
  let consentModalEl = null;
  let timerEl = null;
  let timerInterval = 0;
  let state = 'idle'; // 'idle' | 'starting' | 'recording' | 'stopping'
  let activeSessionId = null;
  let activeRecorder = null;
  let activeKind = 'audio';
  let startedAtMs = 0;
  let pendingCancel = false;
  let startAborted = false;
  let uploadChain = Promise.resolve();
  let chunkUploadFailed = false;
  let finishingPromise = null;
  let escListener = null;

  const ensureStyles = () => {
    try {
      if (typeof injectStyle === 'function') injectStyle('call-recorder', RECORDER_CSS);
    } catch {
      // Ignore style injection errors.
    }
  };

  const getMountParent = () => document.body || document.documentElement;

  const pruneEndedTracks = () => {
    for (const track of Array.from(liveTracks)) {
      if (!track || track.readyState === 'ended') {
        liveTracks.delete(track);
      }
    }
  };

  const stopTimer = () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = 0;
    }
  };

  const startTimer = () => {
    stopTimer();
    timerInterval = setInterval(() => {
      if (!timerEl || state !== 'recording') return;
      const elapsed = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
      timerEl.textContent = formatDuration(elapsed);
    }, 500);
  };

  const closeConsentModal = () => {
    if (escListener) {
      try { removeEventListener('keydown', escListener, true); } catch {}
      escListener = null;
    }
    if (consentModalEl) {
      try { RocketCore?.unregisterOwnedRoot?.(consentModalEl); } catch {}
      try { consentModalEl.remove(); } catch {}
      consentModalEl = null;
    }
  };

  const removePill = () => {
    if (pillEl) {
      try { RocketCore?.unregisterOwnedRoot?.(pillEl); } catch {}
      try { pillEl.remove(); } catch {}
      pillEl = null;
      timerEl = null;
    }
  };

  const renderPill = () => {
    pruneEndedTracks();
    const hasLive = liveTracks.size > 0;
    if (!hasLive && state === 'idle') {
      closeConsentModal();
      removePill();
      return;
    }
    ensureStyles();
    const parent = getMountParent();
    if (!parent || typeof el !== 'function') return;

    if (!pillEl) {
      pillEl = el('div', {
        className: 'rk-call-pill',
        'data-rk-ui': '1',
        role: 'region',
        'aria-label': 'Call Recorder',
      });
      try { RocketCore?.registerOwnedRoot?.(pillEl); } catch {}
      parent.appendChild(pillEl);
    }

    const kind = state === 'recording' || state === 'stopping'
      ? activeKind
      : detectCallKind(Array.from(liveTracks));

    const dot = el('span', {
      className: state === 'recording' ? 'rk-call-dot rk-call-dot-live' : 'rk-call-dot',
      'aria-hidden': 'true',
    });
    const elapsed = state === 'recording' || state === 'stopping'
      ? Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000))
      : 0;
    timerEl = el('span', { className: 'rk-call-timer' }, state === 'idle' ? 'Call detected' : formatDuration(elapsed));
    const kindBadge = el('span', { className: 'rk-call-kind' }, kind);
    const meta = el('div', { className: 'rk-call-meta' }, dot, timerEl, kindBadge);

    const actions = el('div', { className: 'rk-call-actions' });
    if (state === 'idle') {
      actions.appendChild(el('button', {
        type: 'button',
        className: 'rk-call-btn rk-call-btn-rec',
        onclick: () => openConsentModal(),
      }, 'Record'));
    } else if (state === 'starting') {
      actions.appendChild(el('button', {
        type: 'button',
        className: 'rk-call-btn',
        disabled: true,
      }, 'Starting…'));
    } else if (state === 'recording') {
      actions.appendChild(el('button', {
        type: 'button',
        className: 'rk-call-btn rk-call-btn-save',
        onclick: () => requestStop(false),
      }, 'Stop & Save'));
      actions.appendChild(el('button', {
        type: 'button',
        className: 'rk-call-btn',
        onclick: () => requestStop(true),
      }, 'Cancel'));
    } else {
      actions.appendChild(el('button', {
        type: 'button',
        className: 'rk-call-btn',
        disabled: true,
      }, 'Saving…'));
    }

    pillEl.replaceChildren(meta, actions);
  };

  const notify = (msg, kind = 'info') => {
    try {
      if (typeof toast === 'function') toast(msg, kind);
    } catch {
      // Ignore toast errors.
    }
  };

  const finalizeSession = (cancel) => {
    if (finishingPromise) return finishingPromise;
    const sessionId = activeSessionId;
    if (!sessionId) {
      state = 'idle';
      stopTimer();
      renderPill();
      return Promise.resolve(null);
    }

    finishingPromise = (async () => {
      try {
        await uploadChain;
      } catch {
        // Upload errors are tracked via chunkUploadFailed.
      }
      const durationSecs = startedAtMs > 0
        ? Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000))
        : 0;
      const shouldCancel = !!cancel;
      const wasUploadFailed = chunkUploadFailed;
      activeSessionId = null;
      activeRecorder = null;
      stopTimer();

      let result = null;
      try {
        result = await ipc.invoke('finish_call_recording', {
          accountId: ACCOUNT_ID,
          sessionId,
          durationSecs,
          cancel: shouldCancel,
        });
      } catch (err) {
        notify(`Failed to finalize call recording: ${err || 'unknown error'}`, 'error');
      } finally {
        startedAtMs = 0;
        pendingCancel = false;
        startAborted = false;
        chunkUploadFailed = false;
        uploadChain = Promise.resolve();
        state = 'idle';
        finishingPromise = null;
        renderPill();
      }

      if (shouldCancel) {
        if (!wasUploadFailed) notify('Call recording cancelled', 'info');
      } else if (result) {
        notify('Call recording saved', 'success');
      }
      return result;
    })();

    return finishingPromise;
  };

  const requestStop = (cancel) => {
    if (state !== 'recording' && state !== 'starting') return;
    if (state === 'starting') startAborted = true;
    pendingCancel = !!cancel;
    state = 'stopping';
    renderPill();
    const rec = activeRecorder;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
        return;
      } catch {
        // Fall through to direct finalize.
      }
    }
    finalizeSession(pendingCancel);
  };

  const uploadChunkBlob = async (sessionId, blob) => {
    if (!blob || !blob.size || chunkUploadFailed || activeSessionId !== sessionId) return;
    let buf;
    try {
      buf = await blob.arrayBuffer();
    } catch {
      return;
    }
    const slices = splitChunkSlices(new Uint8Array(buf), MAX_RAW_CHUNK_BYTES);
    for (let i = 0; i < slices.length; i += 1) {
      if (chunkUploadFailed || activeSessionId !== sessionId) return;
      const dataBase64 = uint8ToBase64(slices[i]);
      try {
        await ipc.invoke('append_call_recording_chunk', {
          accountId: ACCOUNT_ID,
          sessionId,
          dataBase64,
        });
      } catch (err) {
        chunkUploadFailed = true;
        notify(`Recording upload interrupted: ${err || 'error'}`, 'error');
        requestStop(true);
        return;
      }
    }
  };

  const startRecording = async () => {
    if (state !== 'idle') return;
    pruneEndedTracks();
    const tracks = Array.from(liveTracks);
    if (!tracks.length) {
      notify('No active call tracks to record', 'error');
      renderPill();
      return;
    }
    if (typeof MediaRecorder !== 'function' || typeof MediaStream !== 'function') {
      notify('Call recording is not supported in this browser runtime', 'error');
      return;
    }

    const kind = detectCallKind(tracks);
    const mimeType = pickRecorderMimeType(kind);
    if (!mimeType) {
      notify('No supported recording format available', 'error');
      return;
    }

    const peer = detectCurrentPeer();
    state = 'starting';
    activeKind = kind;
    pendingCancel = false;
    startAborted = false;
    chunkUploadFailed = false;
    uploadChain = Promise.resolve();
    renderPill();

    let sessionId = null;
    try {
      sessionId = await ipc.invoke('start_call_recording', {
        accountId: ACCOUNT_ID,
        peer,
        kind,
        mimeType,
      });
    } catch (err) {
      const aborted = startAborted;
      startAborted = false;
      state = 'idle';
      renderPill();
      if (!aborted) {
        notify(`Could not start call recording: ${err || 'error'}`, 'error');
      }
      return;
    }

    if (!sessionId || typeof sessionId !== 'string') {
      startAborted = false;
      state = 'idle';
      renderPill();
      notify('Could not start call recording', 'error');
      return;
    }

    if (startAborted || state !== 'starting') {
      startAborted = false;
      state = 'idle';
      renderPill();
      try {
        await ipc.invoke('finish_call_recording', {
          accountId: ACCOUNT_ID,
          sessionId,
          durationSecs: 0,
          cancel: true,
        });
      } catch {
        // Best-effort cleanup when cancelled while starting.
      }
      return;
    }

    try {
      const stream = new MediaStream(tracks);
      const recorder = new MediaRecorder(stream, { mimeType });
      activeSessionId = sessionId;
      activeRecorder = recorder;
      startedAtMs = Date.now();
      state = 'recording';

      recorder.ondataavailable = (evt) => {
        const data = evt && evt.data;
        if (!data || !data.size) return;
        uploadChain = uploadChain.then(() => uploadChunkBlob(sessionId, data));
      };
      recorder.onerror = () => {
        notify('MediaRecorder error encountered', 'error');
        requestStop(false);
      };
      recorder.onstop = () => {
        finalizeSession(pendingCancel);
      };

      recorder.start(TIMESLICE_MS);
      startTimer();
      renderPill();
    } catch (err) {
      activeSessionId = sessionId;
      activeRecorder = null;
      await finalizeSession(true);
      notify(`Could not start recorder: ${err || 'error'}`, 'error');
    }
  };

  const openConsentModal = () => {
    if (state !== 'idle' || consentModalEl) return;
    ensureStyles();
    const parent = getMountParent();
    if (!parent || typeof el !== 'function') return;

    const peer = detectCurrentPeer();
    const backdrop = el('div', {
      className: 'rk-call-backdrop',
      'data-rk-ui': '1',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Call Recording Consent',
      onclick: (e) => {
        if (e.target === backdrop) closeConsentModal();
      },
    });

    const cancelBtn = el('button', {
      type: 'button',
      className: 'rk-call-btn',
      onclick: () => closeConsentModal(),
    }, 'Cancel');

    const confirmBtn = el('button', {
      type: 'button',
      className: 'rk-call-btn rk-call-btn-rec',
      onclick: () => {
        closeConsentModal();
        startRecording();
      },
    }, 'Start recording');

    const modal = el('div', { className: 'rk-call-modal' },
      el('h3', '', 'Participant Consent Required'),
      el('p', '', 'Before recording this call, make sure you have informed and obtained consent from all participants in accordance with your local laws and platform terms of service.'),
      el('div', { className: 'rk-call-peer-note' }, `Call participant: ${peer}`),
      el('div', { className: 'rk-call-modal-actions' }, cancelBtn, confirmBtn),
    );

    backdrop.appendChild(modal);
    try { RocketCore?.registerOwnedRoot?.(backdrop); } catch {}
    consentModalEl = backdrop;
    parent.appendChild(backdrop);

    escListener = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeConsentModal();
      }
    };
    try { addEventListener('keydown', escListener, true); } catch {}
    confirmBtn.focus?.();
  };

  const trackEndedHandler = () => {
    pruneEndedTracks();
    if (liveTracks.size === 0 && state === 'recording') {
      requestStop(false);
    } else {
      renderPill();
    }
  };

  const registerTrack = (track) => {
    if (!track || typeof track !== 'object') return;
    if (track.kind !== 'audio' && track.kind !== 'video') return;
    if (track.readyState === 'ended') return;
    liveTracks.add(track);
    if (!observedTracks.has(track) && typeof track.addEventListener === 'function') {
      observedTracks.add(track);
      try {
        track.addEventListener('ended', trackEndedHandler);
      } catch {
        // Ignore listener errors.
      }
    }
    renderPill();
  };

  const attachPeerConnection = (pc) => {
    if (!pc || observedPcs.has(pc)) return;
    observedPcs.add(pc);

    if (typeof pc.addEventListener === 'function') {
      try {
        pc.addEventListener('track', (ev) => {
          try {
            if (ev && ev.track) registerTrack(ev.track);
            if (ev && Array.isArray(ev.streams)) {
              for (let i = 0; i < ev.streams.length; i += 1) {
                const st = ev.streams[i];
                if (st && typeof st.getTracks === 'function') {
                  const list = st.getTracks();
                  for (let j = 0; j < list.length; j += 1) registerTrack(list[j]);
                }
              }
            }
          } catch {
            // Ignore malformed track events.
          }
        });

        const onStateChange = () => {
          try {
            const cs = pc.connectionState || pc.iceConnectionState || '';
            if (cs === 'closed' || cs === 'failed') {
              pruneEndedTracks();
              if (liveTracks.size === 0 && state === 'recording') {
                requestStop(false);
              } else {
                renderPill();
              }
            }
          } catch {
            // Ignore state inspection errors.
          }
        };
        pc.addEventListener('connectionstatechange', onStateChange);
        pc.addEventListener('iceconnectionstatechange', onStateChange);
      } catch {
        // Ignore listener attachment errors.
      }
    }

    if (typeof pc.addTrack === 'function') {
      const origAddTrack = pc.addTrack;
      pc.addTrack = function (track) {
        try {
          registerTrack(track);
        } catch {
          // Ignore tracking errors.
        }
        return origAddTrack.apply(this, arguments);
      };
    }
  };

  const installWebRtcHook = () => {
    try {
      const OrigPC = window.RTCPeerConnection;
      if (typeof OrigPC !== 'function' || OrigPC.__rocketRecWrapped) return;

      const WrappedPC = function RTCPeerConnection(...args) {
        const pc = new OrigPC(...args);
        try {
          attachPeerConnection(pc);
        } catch {
          // Never break WebRTC peer creation.
        }
        return pc;
      };

      WrappedPC.prototype = OrigPC.prototype;
      try {
        Object.setPrototypeOf(WrappedPC, OrigPC);
      } catch {
        // Ignore if environment forbids setPrototypeOf.
      }

      const skipKeys = new Set(['prototype', 'length', 'name', 'arguments', 'caller']);
      const names = Object.getOwnPropertyNames(OrigPC);
      for (let i = 0; i < names.length; i += 1) {
        const key = names[i];
        if (skipKeys.has(key)) continue;
        try {
          const desc = Object.getOwnPropertyDescriptor(OrigPC, key);
          if (desc) Object.defineProperty(WrappedPC, key, desc);
        } catch {
          // Ignore non-configurable static descriptors.
        }
      }
      try {
        Object.defineProperty(WrappedPC, '__rocketRecWrapped', { value: true, configurable: false, enumerable: false });
      } catch {
        WrappedPC.__rocketRecWrapped = true;
      }

      window.RTCPeerConnection = WrappedPC;
    } catch {
      // Never break page boot if RTCPeerConnection cannot be wrapped.
    }
  };

  try {
    addEventListener('beforeunload', () => {
      if (state === 'recording' && activeSessionId) {
        requestStop(false);
      }
    });
  } catch {
    // Ignore environments without window events.
  }

  installWebRtcHook();

  window.__RocketRecorder = {
    pickRecorderMimeType,
    uint8ToBase64,
    splitChunkSlices,
    detectCallKind,
    formatDuration,
    MAX_RAW_CHUNK_BYTES,
    TIMESLICE_MS,
  };
};
