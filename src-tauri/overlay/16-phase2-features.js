{
  // Phase 2 Overlay Engine: Full Profile API Pagination & In-App Watch Profile Runner.
  // Runs block-scoped inside the single shared IIFE after 15-discreet.js and before 99-bootstrap.js.

  const IG_APP_ID = '936619743392459';
  const PAGE_BASE_DELAY_MS = 2500;
  const PAGE_JITTER_MS = 1500;
  const WATCH_ENDPOINT_DELAY_MS = 2500;
  const ENQUEUE_BATCH_SIZE = 25;
  const WATCH_MAX_ITEMS = 100;
  const FFMPEG_HINT_COOLDOWN_MS = 30000;

  const RE_AUTH_CHALLENGE = /\b(?:checkpoint_required|challenge_required|login_required)\b/i;

  const PHASE2_CSS = `
.rk-archive-pill {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 2147483645;
  min-width: 268px;
  max-width: min(380px, calc(100vw - 36px));
  padding: 10px 14px;
  border-radius: 18px;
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
  justify-content: space-between;
  gap: 12px;
}
.rk-archive-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rk-archive-title {
  font-weight: 600;
  color: var(--rk-ink, #f3f5f8);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rk-archive-meta {
  font-size: calc(11.5px * var(--rk-scale, 1));
  color: var(--rk-muted, #9aa1ad);
  font-variant-numeric: tabular-nums;
}
.rk-archive-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.rk-archive-btn {
  appearance: none;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.16));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  font-size: calc(11.5px * var(--rk-scale, 1));
  font-weight: 600;
  cursor: pointer;
}
.rk-archive-btn:hover {
  border-color: var(--rk-accent, #F99131);
  color: var(--rk-accent, #F99131);
}
.rk-archive-btn-danger:hover {
  border-color: var(--rk-danger, #ff6b7a);
  color: var(--rk-danger, #ff6b7a);
}
`.trim();

  let lastFfmpegHintAt = 0;

  const isAllowedCdnUrl = (raw) => {
    if (typeof raw !== 'string' || !raw.startsWith('https://')) return false;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      return host.endsWith('.cdninstagram.com') || host.endsWith('.fbcdn.net');
    } catch {
      return false;
    }
  };

  const toNullableNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const safeParseJson = (val) => {
    if (typeof val !== 'string') return val;
    const trimmed = val.trim();
    if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return null;
    try { return JSON.parse(trimmed); } catch { return null; }
  };

  const shouldPauseOnStatus = (status, jsonBody) => {
    const code = Number(status);
    if (code === 429 || code === 401 || code === 403) return true;
    if (jsonBody == null) return false;
    if (typeof jsonBody === 'string') return RE_AUTH_CHALLENGE.test(jsonBody);
    if (typeof jsonBody === 'object') {
      const probeFields = [
        jsonBody.message,
        jsonBody.error_type,
        jsonBody.error,
        jsonBody.status,
        jsonBody.checkpoint_url,
        jsonBody.challenge,
      ];
      for (let i = 0; i < probeFields.length; i += 1) {
        const val = probeFields[i];
        if (typeof val === 'string' && RE_AUTH_CHALLENGE.test(val)) return true;
      }
      try {
        const serialized = JSON.stringify(jsonBody);
        if (serialized && RE_AUTH_CHALLENGE.test(serialized)) return true;
      } catch {
        // Ignore circular/unserializable bodies.
      }
    }
    return false;
  };

  const pauseReasonFor = (status, jsonBody) => {
    const code = Number(status);
    if (code === 429) return 'Rate limited (HTTP 429)';
    if (code === 401) return 'Session expired (HTTP 401)';
    if (code === 403) return 'Access denied (HTTP 403)';
    const hay = typeof jsonBody === 'string'
      ? jsonBody
      : (() => { try { return JSON.stringify(jsonBody || {}); } catch { return ''; } })();
    const match = RE_AUTH_CHALLENGE.exec(hay);
    if (match) return `Instagram requested ${match[0]}`;
    return code > 0 ? `HTTP ${code}` : 'Paused for safety';
  };

  const getAudioFromNodeOrCache = (node, mediaId, audioCache) => {
    if (node && typeof node.video_dash_manifest === 'string' && node.video_dash_manifest.trim()) {
      const dash = window.__RocketStealth?.extractDashStreams?.(node.video_dash_manifest);
      if (dash && Array.isArray(dash.audio) && dash.audio.length && isAllowedCdnUrl(dash.audio[0].url)) {
        return dash.audio[0].url;
      }
    }
    const map = audioCache instanceof Map ? audioCache : window.__RocketAudioCache;
    if (map && typeof map.get === 'function') {
      const keys = [mediaId, node?.code, node?.shortcode, node?.id, node?.pk, node?.media_id];
      for (let i = 0; i < keys.length; i += 1) {
        if (!keys[i]) continue;
        const hit = map.get(String(keys[i]));
        if (isAllowedCdnUrl(hit)) return hit;
      }
    }
    return null;
  };

  const normalizeMediaNode = (rawNode, opts = {}) => {
    if (!rawNode || typeof rawNode !== 'object') return null;
    const node = rawNode.node && typeof rawNode.node === 'object' ? rawNode.node : rawNode;
    const mediaId = String(node.code || node.shortcode || node.id || node.pk || node.media_id || '').trim();
    if (!mediaId) return null;

    const candidates = [];
    const seenUrls = new Set();
    const pushCandidate = (url, width, height, bitrate) => {
      if (!isAllowedCdnUrl(url) || seenUrls.has(url)) return;
      seenUrls.add(url);
      candidates.push({
        url,
        width: toNullableNum(width),
        height: toNullableNum(height),
        bitrate: toNullableNum(bitrate),
      });
    };

    const isVideo = node.media_type === 2
      || node.is_video === true
      || (Array.isArray(node.video_versions) && node.video_versions.length > 0)
      || isAllowedCdnUrl(node.video_url);

    if (Array.isArray(node.video_versions)) {
      for (let i = 0; i < node.video_versions.length; i += 1) {
        const v = node.video_versions[i];
        if (v && typeof v === 'object') {
          pushCandidate(v.url, v.width, v.height, v.bitrate ?? v.bandwidth);
        }
      }
    }
    if (isAllowedCdnUrl(node.video_url)) {
      pushCandidate(node.video_url, node.dimensions?.width, node.dimensions?.height, null);
    }
    if (isVideo && typeof node.video_dash_manifest === 'string' && node.video_dash_manifest.trim()) {
      const dash = window.__RocketStealth?.extractDashStreams?.(node.video_dash_manifest);
      if (dash && Array.isArray(dash.video)) {
        for (let i = 0; i < dash.video.length; i += 1) {
          const dv = dash.video[i];
          if (dv) pushCandidate(dv.url, dv.width, dv.height, dv.bitrate);
        }
      }
    }
    if (!isVideo) {
      if (node.image_versions2 && Array.isArray(node.image_versions2.candidates)) {
        for (let i = 0; i < node.image_versions2.candidates.length; i += 1) {
          const im = node.image_versions2.candidates[i];
          if (im && typeof im === 'object') pushCandidate(im.url, im.width, im.height, im.bitrate);
        }
      }
      if (isAllowedCdnUrl(node.display_url)) {
        pushCandidate(node.display_url, node.dimensions?.width, node.dimensions?.height, null);
      }
    } else if (!candidates.length) {
      if (node.image_versions2 && Array.isArray(node.image_versions2.candidates)) {
        for (let i = 0; i < node.image_versions2.candidates.length; i += 1) {
          const im = node.image_versions2.candidates[i];
          if (im && typeof im === 'object') pushCandidate(im.url, im.width, im.height, im.bitrate);
        }
      }
      if (isAllowedCdnUrl(node.display_url)) {
        pushCandidate(node.display_url, node.dimensions?.width, node.dimensions?.height, null);
      }
    }

    candidates.sort((a, b) => {
      const areaA = (a.width || 0) * (a.height || 0);
      const areaB = (b.width || 0) * (b.height || 0);
      if (areaB !== areaA) return areaB - areaA;
      return (b.bitrate || 0) - (a.bitrate || 0);
    });

    if (!candidates.length) return null;

    const productType = String(node.product_type || '').toLowerCase();
    const isReel = productType === 'clips' || node.is_reel === true || !!node.clips_metadata || opts.defaultMediaType === 'reel';
    const mediaType = opts.forceMediaType || (isReel ? 'reel' : 'post');
    const author = String(
      node.user?.username || node.owner?.username || opts.username || '',
    ).trim().replace(/^@/, '') || null;
    const audioUrl = isVideo ? getAudioFromNodeOrCache(node, mediaId, opts.audioCache) : null;

    const normalized = {
      mediaId,
      code: node.code || node.shortcode || mediaId,
      url: candidates[0].url,
      candidates,
      author,
      mediaType,
      isVideo,
      productType: productType || null,
      takenAt: toNullableNum(node.taken_at ?? node.taken_at_timestamp),
    };
    if (audioUrl) normalized.audioUrl = audioUrl;
    return normalized;
  };

  const unwrapFeedContainer = (json) => {
    const parsed = safeParseJson(json);
    if (!parsed || typeof parsed !== 'object') return null;
    if (Array.isArray(parsed.items)) {
      return {
        rawItems: parsed.items,
        hasNext: !!(parsed.more_available ?? parsed.has_more ?? parsed.paging_info?.more_available),
        endCursor: parsed.next_max_id || parsed.paging_info?.max_id || parsed.end_cursor || null,
      };
    }
    const timeline = parsed.data?.user?.edge_owner_to_timeline_media || parsed.edge_owner_to_timeline_media;
    if (timeline && Array.isArray(timeline.edges)) {
      return {
        rawItems: timeline.edges,
        hasNext: !!timeline.page_info?.has_next_page,
        endCursor: timeline.page_info?.end_cursor || null,
      };
    }
    if (Array.isArray(parsed.edges)) {
      return {
        rawItems: parsed.edges,
        hasNext: !!parsed.page_info?.has_next_page,
        endCursor: parsed.page_info?.end_cursor || null,
      };
    }
    if (Array.isArray(parsed.data?.items)) {
      return {
        rawItems: parsed.data.items,
        hasNext: !!(parsed.data.more_available ?? parsed.data.has_more),
        endCursor: parsed.data.next_max_id || parsed.data.end_cursor || null,
      };
    }
    return null;
  };

  const parseProfilePageResponse = (json, opts = {}) => {
    const container = unwrapFeedContainer(json);
    if (!container) return { items: [], hasNext: false, endCursor: null };
    const items = [];
    const seen = new Set();
    for (let i = 0; i < container.rawItems.length; i += 1) {
      const entry = container.rawItems[i];
      const target = entry && typeof entry === 'object' && entry.media && typeof entry.media === 'object'
        ? entry.media
        : entry;
      const norm = normalizeMediaNode(target, opts);
      if (!norm || seen.has(norm.mediaId)) continue;
      seen.add(norm.mediaId);
      items.push(norm);
    }
    return {
      items,
      hasNext: !!container.hasNext,
      endCursor: container.endCursor ? String(container.endCursor) : null,
    };
  };

  const extractWatchItems = (payloads, opts = {}) => {
    const includePosts = opts.includePosts !== false;
    const includeReels = opts.includeReels !== false;
    const includeStories = !!opts.includeStories;
    const maxItems = Math.min(Math.max(1, Number(opts.maxItems) || WATCH_MAX_ITEMS), WATCH_MAX_ITEMS);
    const username = opts.username ? String(opts.username).trim().replace(/^@/, '') : null;
    const audioCache = opts.audioCache;

    const out = [];
    const seen = new Set();

    const pushList = (list, forcedType) => {
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length && out.length < maxItems; i += 1) {
        const raw = list[i];
        const unwrapped = raw && typeof raw === 'object' && raw.media && typeof raw.media === 'object'
          ? raw.media
          : raw;
        const norm = normalizeMediaNode(unwrapped, {
          username,
          audioCache,
          forceMediaType: forcedType === 'story' ? 'story' : (forcedType === 'reel' ? 'reel' : undefined),
        });
        if (!norm) continue;
        const dedupKey = norm.mediaId || norm.url;
        if (seen.has(dedupKey) || seen.has(norm.url)) continue;
        if (norm.mediaType === 'post' && !includePosts) continue;
        if (norm.mediaType === 'reel' && !includeReels) continue;
        if (norm.mediaType === 'story' && !includeStories) continue;

        seen.add(dedupKey);
        seen.add(norm.url);
        const req = {
          url: norm.url,
          candidates: norm.candidates,
          author: norm.author || username || null,
          mediaId: norm.mediaId || null,
          index: out.length,
          mediaType: norm.mediaType,
          qualityOverride: opts.qualityOverride || null,
        };
        if (norm.audioUrl) req.audioUrl = norm.audioUrl;
        out.push(req);
      }
    };

    if (Array.isArray(payloads)) {
      pushList(payloads, null);
      return out;
    }
    if (!payloads || typeof payloads !== 'object') return out;

    if (includePosts && Array.isArray(payloads.posts)) {
      pushList(payloads.posts, 'post');
    }
    if (includeReels && Array.isArray(payloads.reels)) {
      pushList(payloads.reels, 'reel');
    }
    if (includeStories && Array.isArray(payloads.stories)) {
      pushList(payloads.stories, 'story');
    }
    return out;
  };

  const checkFfmpegHintIfNeeded = (requests) => {
    const needsMux = Array.isArray(requests) && requests.some((r) => r && isAllowedCdnUrl(r.audioUrl));
    if (!needsMux) return Promise.resolve(null);
    if (!ipc || typeof ipc.hasTauri !== 'function' || !ipc.hasTauri()) return Promise.resolve(null);
    return ipc.invoke('check_ffmpeg')
      .then((status) => {
        if (status && status.available === false) {
          const now = Date.now();
          if (now - lastFfmpegHintAt > FFMPEG_HINT_COOLDOWN_MS) {
            lastFfmpegHintAt = now;
            const hint = status.installHint || 'ffmpeg';
            toast(`Video + audio muxing needs ffmpeg (${hint})`, 'info');
          }
        }
        return status;
      })
      .catch(() => null);
  };

  const igFetchJson = async (url) => {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        'x-ig-app-id': IG_APP_ID,
        accept: 'application/json',
      },
    });
    let data = null;
    try {
      const txt = await res.text();
      data = safeParseJson(txt);
    } catch {
      data = null;
    }
    return { status: res.status || 0, ok: !!res.ok, data };
  };

  const sleepInterruptible = (ms, state) => new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (state && state._wake === resolve) state._wake = null;
      resolve();
    }, Math.max(0, ms));
    if (state) {
      state._wake = () => {
        clearTimeout(timer);
        state._wake = null;
        resolve();
      };
    }
  });

  // ── Archive Engine State & Glass Pill UI ──────────────────────────────
  let archiveState = null;
  let pillEl = null;
  let pillTitleEl = null;
  let pillMetaEl = null;
  let pillPauseBtn = null;

  const removePill = () => {
    if (pillEl) {
      unregisterOwnedRoot(pillEl);
      pillEl.remove();
      pillEl = null;
      pillTitleEl = null;
      pillMetaEl = null;
      pillPauseBtn = null;
    }
  };

  const ensurePill = () => {
    if (pillEl) return pillEl;
    injectStyle('phase2', PHASE2_CSS);
    pillTitleEl = el('div', { className: 'rk-archive-title' }, '');
    pillMetaEl = el('div', { className: 'rk-archive-meta' }, '');
    pillPauseBtn = el('button', {
      type: 'button',
      className: 'rk-archive-btn',
      onclick: () => {
        if (!archiveState) return;
        if (archiveState.paused) resumeArchive();
        else pauseArchive();
      },
    }, 'Pause');
    const cancelBtn = el('button', {
      type: 'button',
      className: 'rk-archive-btn rk-archive-btn-danger',
      onclick: () => cancelArchive(),
    }, 'Cancel');

    pillEl = el('div', {
      className: 'rk-archive-pill',
      'data-rk-ui': '1',
      role: 'status',
      'aria-live': 'polite',
    },
      el('div', { className: 'rk-archive-info' }, pillTitleEl, pillMetaEl),
      el('div', { className: 'rk-archive-actions' }, pillPauseBtn, cancelBtn),
    );
    registerOwnedRoot(pillEl);
    (document.body || document.documentElement).appendChild(pillEl);
    return pillEl;
  };

  const renderPill = () => {
    if (!archiveState) {
      removePill();
      return;
    }
    ensurePill();
    const s = archiveState;
    const label = s.cancelled
      ? 'Cancelled'
      : s.done
        ? 'Done'
        : s.paused
          ? (s.pauseReason ? `Paused (${s.pauseReason})` : 'Paused')
          : 'Archiving…';
    if (pillTitleEl) pillTitleEl.textContent = `@${s.username} — ${label}`;
    if (pillMetaEl) {
      const capText = s.maxItems > 0 ? ` / ${s.maxItems}` : '';
      pillMetaEl.textContent = `Page ${s.pages} · ${s.fetched}${capText} fetched · ${s.queued} queued`;
    }
    if (pillPauseBtn) {
      pillPauseBtn.textContent = s.paused ? 'Resume' : 'Pause';
      pillPauseBtn.disabled = !!(s.done || s.cancelled);
    }
  };

  const enqueueBatch = async (batch, qualityOverride) => {
    if (!Array.isArray(batch) || !batch.length) return 0;
    const requests = batch.map((it, idx) => {
      const req = {
        url: it.url,
        candidates: Array.isArray(it.candidates) ? it.candidates : [],
        author: it.author || null,
        mediaId: it.mediaId || null,
        index: idx,
        mediaType: it.mediaType === 'reel' ? 'reel' : 'post',
        qualityOverride: qualityOverride || null,
      };
      if (isAllowedCdnUrl(it.audioUrl)) req.audioUrl = it.audioUrl;
      return req;
    });
    await checkFfmpegHintIfNeeded(requests);
    if (!ipc || typeof ipc.hasTauri !== 'function' || !ipc.hasTauri()) {
      return requests.length;
    }
    await ipc.invoke('enqueue_downloads', {
      accountId: Number(RocketCore.accountId) || 1,
      items: requests,
    });
    return requests.length;
  };

  const resolveUserIdAndInitialPage = async (username) => {
    const url = `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`;
    const res = await igFetchJson(url);
    if (shouldPauseOnStatus(res.status, res.data)) {
      return { paused: true, reason: pauseReasonFor(res.status, res.data) };
    }
    if (!res.ok || !res.data) {
      return { error: `Failed to resolve @${username} (HTTP ${res.status || 'network'})` };
    }
    const user = res.data?.data?.user || res.data?.user || null;
    const userId = user?.id ? String(user.id) : null;
    if (!userId) return { error: `Could not find user ID for @${username}` };
    const initialPage = parseProfilePageResponse(res.data, { username });
    return { userId, initialPage };
  };

  const runArchiveLoop = async (state) => {
    if (state._running) return;
    state._running = true;
    try {
      if (!state.userId) {
        const resolved = await resolveUserIdAndInitialPage(state.username);
        if (state.cancelled) return;
        if (resolved.paused) {
          state.paused = true;
          state.pauseReason = resolved.reason;
          toast(`Paused @${state.username} archive: ${resolved.reason}`, 'error');
          renderPill();
          return;
        }
        if (resolved.error) {
          state.paused = true;
          state.pauseReason = resolved.error;
          toast(resolved.error, 'error');
          renderPill();
          return;
        }
        state.userId = resolved.userId;
      }

      while (!state.cancelled && !state.paused && !state.done) {
        if (state.maxItems > 0 && state.fetched >= state.maxItems) {
          state.done = true;
          break;
        }
        const cursorPart = state.cursor ? `&max_id=${encodeURIComponent(state.cursor)}` : '';
        const url = `https://www.instagram.com/api/v1/feed/user/${encodeURIComponent(state.userId)}/?count=33${cursorPart}`;
        const res = await igFetchJson(url);
        if (state.cancelled) break;

        if (shouldPauseOnStatus(res.status, res.data)) {
          state.paused = true;
          state.pauseReason = pauseReasonFor(res.status, res.data);
          toast(`Paused @${state.username} archive: ${state.pauseReason}`, 'error');
          renderPill();
          return;
        }
        if (!res.ok) {
          state.paused = true;
          state.pauseReason = `HTTP ${res.status || 'network error'}`;
          toast(`Paused @${state.username} archive: ${state.pauseReason}`, 'error');
          renderPill();
          return;
        }

        const page = parseProfilePageResponse(res.data, { username: state.username });
        state.pages += 1;

        const batch = [];
        for (let i = 0; i < page.items.length; i += 1) {
          const it = page.items[i];
          if (state.seenIds.has(it.mediaId)) continue;
          if (state.maxItems > 0 && state.fetched >= state.maxItems) break;
          state.seenIds.add(it.mediaId);
          state.fetched += 1;
          batch.push(it);
        }

        for (let i = 0; i < batch.length; i += ENQUEUE_BATCH_SIZE) {
          if (state.cancelled) break;
          const slice = batch.slice(i, i + ENQUEUE_BATCH_SIZE);
          try {
            const added = await enqueueBatch(slice, state.quality);
            state.queued += added;
          } catch (err) {
            state.paused = true;
            state.pauseReason = 'Enqueue failed';
            toast(`Archive enqueue failed: ${err?.message || err}`, 'error');
            renderPill();
            return;
          }
          renderPill();
        }

        if (!page.hasNext || !page.endCursor || (state.maxItems > 0 && state.fetched >= state.maxItems)) {
          state.done = true;
          break;
        }
        state.cursor = page.endCursor;
        renderPill();

        const waitMs = PAGE_BASE_DELAY_MS + Math.floor(Math.random() * PAGE_JITTER_MS);
        await sleepInterruptible(waitMs, state);
      }

      if (state.done && !state.cancelled) {
        toast(`Queued ${state.queued} items from @${state.username}`, 'success');
        renderPill();
        setTimeout(() => {
          if (archiveState === state && state.done) {
            archiveState = null;
            removePill();
          }
        }, 4500);
      }
    } finally {
      state._running = false;
    }
  };

  const pauseArchive = () => {
    if (!archiveState || archiveState.done || archiveState.cancelled) return false;
    archiveState.paused = true;
    archiveState.pauseReason = '';
    if (typeof archiveState._wake === 'function') archiveState._wake();
    renderPill();
    return true;
  };

  const resumeArchive = () => {
    if (!archiveState || archiveState.done || archiveState.cancelled) return false;
    archiveState.paused = false;
    archiveState.pauseReason = '';
    renderPill();
    runArchiveLoop(archiveState);
    return true;
  };

  const cancelArchive = () => {
    if (!archiveState) return false;
    archiveState.cancelled = true;
    archiveState.paused = false;
    if (typeof archiveState._wake === 'function') archiveState._wake();
    archiveState = null;
    removePill();
    toast('Profile archive cancelled', 'info');
    return true;
  };

  const startProfileArchive = ({ username, userId = null, maxItems = 0, quality = null } = {}) => {
    const cleanUser = String(username || '').trim().replace(/^@/, '');
    if (!cleanUser) {
      toast('Missing username for profile archive', 'error');
      return null;
    }
    if (archiveState && !archiveState.done && !archiveState.cancelled) {
      archiveState.cancelled = true;
      if (typeof archiveState._wake === 'function') archiveState._wake();
    }
    archiveState = {
      username: cleanUser,
      userId: userId ? String(userId) : null,
      maxItems: Math.max(0, Number(maxItems) || 0),
      quality: quality || null,
      cursor: null,
      pages: 0,
      fetched: 0,
      queued: 0,
      seenIds: new Set(),
      paused: false,
      pauseReason: '',
      done: false,
      cancelled: false,
      _running: false,
      _wake: null,
    };
    renderPill();
    runArchiveLoop(archiveState);
    return archiveState;
  };

  // ── In-App Watch Profile Runner ───────────────────────────────────────
  const watchQueue = [];
  let watchRunning = false;

  const reportWatch = (accountId, watchId, items, error) => {
    if (!ipc || typeof ipc.invoke !== 'function') return Promise.resolve(0);
    return ipc.invoke('watch_report_items', {
      accountId: Number(accountId),
      watchId: String(watchId),
      items: Array.isArray(items) ? items : [],
      error: error ? String(error) : null,
    }).catch(() => 0);
  };

  const executeSingleWatchCheck = async (payload) => {
    const accountId = Number(payload.accountId);
    const watchId = String(payload.watchId || '');
    const username = String(payload.username || '').trim().replace(/^@/, '');
    const includePosts = payload.includePosts !== false;
    const includeReels = payload.includeReels !== false;
    const includeStories = !!payload.includeStories;

    if (!watchId || !username) {
      await reportWatch(accountId, watchId, [], 'Invalid watch payload');
      return;
    }

    try {
      const profileRes = await igFetchJson(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
      );
      if (shouldPauseOnStatus(profileRes.status, profileRes.data)) {
        await reportWatch(accountId, watchId, [], pauseReasonFor(profileRes.status, profileRes.data));
        return;
      }
      if (!profileRes.ok || !profileRes.data) {
        await reportWatch(accountId, watchId, [], `Profile lookup failed (HTTP ${profileRes.status || 'network'})`);
        return;
      }

      const user = profileRes.data?.data?.user || profileRes.data?.user || null;
      const userId = user?.id ? String(user.id) : null;
      const collected = { posts: [], reels: [], stories: [] };

      if (includePosts) {
        const edges = user?.edge_owner_to_timeline_media?.edges;
        if (Array.isArray(edges) && edges.length) {
          collected.posts = edges.map((e) => (e && e.node ? e.node : e)).filter(Boolean);
        } else if (userId) {
          await sleepInterruptible(WATCH_ENDPOINT_DELAY_MS, null);
          const feedRes = await igFetchJson(
            `https://www.instagram.com/api/v1/feed/user/${encodeURIComponent(userId)}/?count=20`,
          );
          if (shouldPauseOnStatus(feedRes.status, feedRes.data)) {
            await reportWatch(accountId, watchId, [], pauseReasonFor(feedRes.status, feedRes.data));
            return;
          }
          if (feedRes.ok && Array.isArray(feedRes.data?.items)) {
            collected.posts = feedRes.data.items;
          }
        }
      }

      if (includeReels && userId) {
        await sleepInterruptible(WATCH_ENDPOINT_DELAY_MS, null);
        const reelsRes = await igFetchJson(
          `https://www.instagram.com/api/v1/clips/user/?target_user_id=${encodeURIComponent(userId)}&page_size=20`,
        );
        if (shouldPauseOnStatus(reelsRes.status, reelsRes.data)) {
          await reportWatch(accountId, watchId, [], pauseReasonFor(reelsRes.status, reelsRes.data));
          return;
        }
        if (reelsRes.ok && Array.isArray(reelsRes.data?.items)) {
          collected.reels = reelsRes.data.items.map((e) => (e && e.media ? e.media : e)).filter(Boolean);
        }
      }

      if (includeStories && userId) {
        await sleepInterruptible(WATCH_ENDPOINT_DELAY_MS, null);
        const storyRes = await igFetchJson(
          `https://www.instagram.com/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(userId)}`,
        );
        if (shouldPauseOnStatus(storyRes.status, storyRes.data)) {
          await reportWatch(accountId, watchId, [], pauseReasonFor(storyRes.status, storyRes.data));
          return;
        }
        const reelsMap = storyRes.data?.reels || storyRes.data?.reels_media;
        if (storyRes.ok && reelsMap) {
          const entry = Array.isArray(reelsMap) ? reelsMap[0] : reelsMap[userId];
          if (entry && Array.isArray(entry.items)) {
            collected.stories = entry.items;
          }
        }
      }

      const items = extractWatchItems(collected, {
        username,
        includePosts,
        includeReels,
        includeStories,
        audioCache: window.__RocketAudioCache,
      });
      await checkFfmpegHintIfNeeded(items);
      await reportWatch(accountId, watchId, items, null);
    } catch (err) {
      await reportWatch(accountId, watchId, [], err?.message || String(err || 'Watch check failed'));
    }
  };

  const drainWatchQueue = async () => {
    if (watchRunning) return;
    watchRunning = true;
    try {
      while (watchQueue.length > 0) {
        const next = watchQueue.shift();
        await executeSingleWatchCheck(next);
        if (watchQueue.length > 0) {
          await sleepInterruptible(WATCH_ENDPOINT_DELAY_MS, null);
        }
      }
    } finally {
      watchRunning = false;
    }
  };

  const handleWatchCheck = (event) => {
    const payload = event && typeof event === 'object' && event.payload ? event.payload : event;
    if (!payload || typeof payload !== 'object') return Promise.resolve();
    const myAccountId = Number(RocketCore.accountId);
    if (Number(payload.accountId) !== myAccountId) return Promise.resolve();
    watchQueue.push(payload);
    return drainWatchQueue();
  };

  if (typeof RocketCore.ipc?.listen === 'function') {
    RocketCore.ipc.listen('rocket://watch-check', handleWatchCheck);
  }

  window.__RocketPhase2 = {
    startProfileArchive,
    pauseArchive,
    resumeArchive,
    cancelArchive,
    getArchiveState: () => (archiveState ? {
      username: archiveState.username,
      pages: archiveState.pages,
      fetched: archiveState.fetched,
      queued: archiveState.queued,
      maxItems: archiveState.maxItems,
      paused: archiveState.paused,
      pauseReason: archiveState.pauseReason,
      done: archiveState.done,
      cancelled: archiveState.cancelled,
    } : null),
    parseProfilePageResponse,
    shouldPauseOnStatus,
    extractWatchItems,
    handleWatchCheck,
    checkFfmpegHintIfNeeded,
  };
};
