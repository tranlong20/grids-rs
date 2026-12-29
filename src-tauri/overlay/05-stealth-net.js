{
  // Early document-start network stealth hooks & passive cache collectors.
  // Runs inside the single shared IIFE after 04-ipc.js and before 06-settings-sync.js.
  const MAX_MEDIA_CACHE = 500;
  const MAX_AUDIO_CACHE = 500;
  const MAX_DASH_XML_CHARS = 2 * 1024 * 1024;
  const MAX_FRIENDSHIP_CACHE = 500;
  const MAX_BLOCKED_ADS = 1000;
  const MAX_DM_MSGS_PER_THREAD = 500;
  const MAX_DM_MSGS_TOTAL = 2000;
  const MAX_DM_THREAD_USERS = 500;
  const MAX_WALK_DEPTH = 24;
  const MAX_WALK_NODES = 5000;
  const MAX_RETAINED_FIELD_CHARS = 128;
  const MAX_RETAINED_TEXT_CHARS = 16000;
  const MAX_RETAINED_MEDIA_URLS = 20;

  const RE_STORY_SEEN = /(?:story\/seen|stories\/reel\/seen|reels\/seen|PolarisAPIStorySeen|view_seen_at)/i;
  const RE_DM_SEEN = /(?:mark_seen|update_seen|seen_state|direct_v2\/threads\/[^/?#\s]+\/(?:items\/[^/?#\s]+\/)?seen(?:[/?#]|$))/i;
  const RE_DM_TYPING = /(?:indicate_activity|is_typing["']?\s*[:=]\s*["']?(?:true|1)|["']typing["']?\s*[:=]\s*["']?(?:true|1)|"action"\s*:\s*"indicate_activity")/i;
  const RE_REMOVE_PATH = /\/direct_v2\/threads\/([^/?#\s]+)\/items\/([^/?#\s]+)/i;
  const RE_THREAD_PATH = /\/direct_v2\/threads\/([^/?#\s]+)/i;
  const RE_DIRECT_WEB_THREAD = /^\/direct\/t\/([^/?#\s]+)/i;
  const RE_THREAD_ID_PARAM = /(?:thread_id|threadId)["']?\s*[:=]\s*["']?([A-Za-z0-9_-]+)/gi;
  const RE_STORY_PATH_USER = /^\/stories\/([\w.]+)/i;
  const RE_NUMERIC_ID = /^\d+$/;

  const mediaCache = window.__RocketMediaCache instanceof Map
    ? window.__RocketMediaCache
    : new Map();
  const audioCache = window.__RocketAudioCache instanceof Map
    ? window.__RocketAudioCache
    : new Map();
  const friendshipCache = window.__RocketFriendshipCache instanceof Map
    ? window.__RocketFriendshipCache
    : new Map();
  const blockedAdIds = window.__RocketBlockedAdIds instanceof Set
    ? window.__RocketBlockedAdIds
    : new Set();

  window.__RocketMediaCache = mediaCache;
  window.__RocketAudioCache = audioCache;
  window.__RocketFriendshipCache = friendshipCache;
  window.__RocketBlockedAdIds = blockedAdIds;

  // Callable allow-once helper with Set-like API for both 08-menus.js and manual inspection.
  const allowOnceKeys = new Set();
  let allowOnceWildcardCount = 0;

  const allowOnceSeen = function (key) {
    const clean = key == null ? '' : String(key).trim().toLowerCase();
    if (!clean || clean === '*') {
      allowOnceWildcardCount += 1;
    } else {
      allowOnceKeys.add(clean);
    }
    return true;
  };
  allowOnceSeen.add = allowOnceSeen;
  allowOnceSeen.has = (key) => {
    const clean = key == null ? '' : String(key).trim().toLowerCase();
    if (!clean || clean === '*') return allowOnceWildcardCount > 0;
    return allowOnceKeys.has(clean);
  };
  allowOnceSeen.delete = (key) => {
    const clean = key == null ? '' : String(key).trim().toLowerCase();
    if (!clean || clean === '*') {
      if (allowOnceWildcardCount > 0) {
        allowOnceWildcardCount -= 1;
        return true;
      }
      return false;
    }
    return allowOnceKeys.delete(clean);
  };
  allowOnceSeen.clear = () => {
    allowOnceKeys.clear();
    allowOnceWildcardCount = 0;
  };
  Object.defineProperty(allowOnceSeen, 'size', {
    enumerable: true,
    configurable: true,
    get() {
      return allowOnceKeys.size + allowOnceWildcardCount;
    },
  });

  const consumeAllowOnce = (url, bodyStr) => {
    if (allowOnceWildcardCount > 0) {
      allowOnceWildcardCount -= 1;
      return true;
    }
    if (!allowOnceKeys.size) return false;
    const hay = `${url || ''}\n${bodyStr || ''}\n${location?.pathname || ''}`.toLowerCase();
    for (const key of allowOnceKeys) {
      if (key && hay.includes(key)) {
        allowOnceKeys.delete(key);
        return true;
      }
    }
    return false;
  };
  allowOnceSeen.consume = consumeAllowOnce;

  if (!window.__RocketAllowOnceSeen) {
    window.__RocketAllowOnceSeen = allowOnceSeen;
  }

  // Bounded session-only DM message cache (used when an unsend event arrives).
  const dmThreadMap = new Map(); // Map<threadId, Map<msgId, msg>>
  const dmThreadUsers = new Map(); // Map<threadId, lowercase username>
  let dmTotalCount = 0;
  const dmSessionOverrides = {
    dmHideSeen: null,
    dmHideTyping: null,
  };
  let lastPersistedDm = {
    dmHideSeen: null,
    dmHideTyping: null,
  };
  let settingsResetSubscribed = false;

  const setMapBounded = (map, key, value, maxSize) => {
    if (!key) return;
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    while (map.size > maxSize) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  };

  const addSetBounded = (set, value, maxSize) => {
    if (!value) return;
    const str = String(value);
    if (set.has(str)) return;
    set.add(str);
    while (set.size > maxSize) {
      const oldest = set.values().next().value;
      if (oldest === undefined) break;
      set.delete(oldest);
    }
  };

  const bodyToString = (body) => {
    if (body == null) return '';
    if (typeof body === 'string') return body;
    if (typeof URLSearchParams === 'function' && body instanceof URLSearchParams) {
      try { return body.toString(); } catch { return ''; }
    }
    if (typeof FormData === 'function' && body instanceof FormData) {
      try {
        const parts = [];
        body.forEach((v, k) => {
          parts.push(`${k}=${typeof v === 'string' ? v : ''}`);
        });
        return parts.join('&');
      } catch {
        return '';
      }
    }
    if (body instanceof ArrayBuffer || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(body))) {
      try {
        if (typeof TextDecoder === 'function') {
          return new TextDecoder('utf-8', { fatal: false }).decode(body);
        }
      } catch {
        return '';
      }
    }
    if (typeof body === 'object') {
      try { return JSON.stringify(body); } catch { return ''; }
    }
    return String(body);
  };

  const isStorySeenRequest = (url, body) => {
    try {
      const u = url == null ? '' : String(url);
      const b = bodyToString(body);
      return RE_STORY_SEEN.test(u) || RE_STORY_SEEN.test(b);
    } catch {
      return false;
    }
  };

  const isDmSeenRequest = (url, body) => {
    try {
      const u = url == null ? '' : String(url);
      const b = bodyToString(body);
      return RE_DM_SEEN.test(u) || RE_DM_SEEN.test(b);
    } catch {
      return false;
    }
  };

  const isDmTypingPayload = (payload) => {
    try {
      if (payload == null) return false;
      if (typeof payload === 'object' && !(payload instanceof ArrayBuffer) && !(typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(payload)) && !(typeof URLSearchParams === 'function' && payload instanceof URLSearchParams) && !(typeof FormData === 'function' && payload instanceof FormData)) {
        if (payload.action === 'indicate_activity') return true;
        if (payload.is_typing === true || payload.typing === true) return true;
        if (payload.is_typing === false || payload.typing === false) {
          return payload.action === 'indicate_activity';
        }
      }
      const text = bodyToString(payload);
      if (!text) return false;
      return RE_DM_TYPING.test(text);
    } catch {
      return false;
    }
  };

  const isHttpsUrl = (value) => typeof value === 'string' && value.startsWith('https://');

  const isAllowedCdnUrl = (value) => {
    if (!isHttpsUrl(value)) return false;
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      return host.endsWith('.cdninstagram.com') || host.endsWith('.fbcdn.net');
    } catch {
      return false;
    }
  };

  const unescapeXmlEntities = (raw) => String(raw || '').replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,
    (match, ent) => {
      switch (ent) {
        case 'amp': return '&';
        case 'lt': return '<';
        case 'gt': return '>';
        case 'quot': return '"';
        case 'apos': return "'";
        default: {
          const code = ent[1] === 'x' || ent[1] === 'X'
            ? parseInt(ent.slice(2), 16)
            : parseInt(ent.slice(1), 10);
          return Number.isFinite(code) && code > 0 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : match;
        }
      }
    },
  );

  const parseXmlAttrs = (attrStr) => {
    const attrs = {};
    if (typeof attrStr !== 'string' || !attrStr) return attrs;
    const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
      attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
    }
    return attrs;
  };

  const extractDashStreams = (manifestXml) => {
    const video = [];
    const audio = [];
    if (typeof manifestXml !== 'string' || !manifestXml || manifestXml.length > MAX_DASH_XML_CHARS) {
      return { video, audio };
    }
    const trimmed = manifestXml.trim();
    if (!trimmed) return { video, audio };

    const seenVideo = new Set();
    const seenAudio = new Set();
    const adaptRe = /<AdaptationSet\b([^>]*)>([\s\S]*?)<\/AdaptationSet>/gi;
    const repRe = /<Representation\b([^>]*)>([\s\S]*?)<\/Representation>/gi;
    const baseUrlRe = /<BaseURL(?:\s[^>]*)?>([\s\S]*?)<\/BaseURL>/i;

    let adaptMatch;
    while ((adaptMatch = adaptRe.exec(trimmed)) !== null) {
      const aAttrs = parseXmlAttrs(adaptMatch[1]);
      const aBody = adaptMatch[2] || '';
      const aContentType = String(aAttrs.contenttype || '').toLowerCase();
      const aMimeType = String(aAttrs.mimetype || '').toLowerCase();

      repRe.lastIndex = 0;
      let repMatch;
      while ((repMatch = repRe.exec(aBody)) !== null) {
        const rAttrs = parseXmlAttrs(repMatch[1]);
        const rBody = repMatch[2] || '';
        const baseMatch = baseUrlRe.exec(rBody);
        if (!baseMatch) continue;
        const url = unescapeXmlEntities(String(baseMatch[1] || '').trim());
        if (!isAllowedCdnUrl(url)) continue;

        const rMime = String(rAttrs.mimetype || '').toLowerCase();
        const isAudio = aContentType === 'audio' || aMimeType.startsWith('audio/') || rMime.startsWith('audio/');
        const isVideo = !isAudio && (aContentType === 'video' || aMimeType.startsWith('video/') || rMime.startsWith('video/'));
        if (!isAudio && !isVideo) continue;

        const cand = {
          url,
          width: toNullableNum(rAttrs.width ?? aAttrs.width),
          height: toNullableNum(rAttrs.height ?? aAttrs.height),
          bitrate: toNullableNum(rAttrs.bandwidth),
        };

        if (isAudio) {
          if (!seenAudio.has(url)) {
            seenAudio.add(url);
            audio.push(cand);
          }
        } else if (!seenVideo.has(url)) {
          seenVideo.add(url);
          video.push(cand);
        }
      }
    }

    video.sort((a, b) => {
      if ((b.width || 0) !== (a.width || 0)) return (b.width || 0) - (a.width || 0);
      if ((b.height || 0) !== (a.height || 0)) return (b.height || 0) - (a.height || 0);
      return (b.bitrate || 0) - (a.bitrate || 0);
    });
    audio.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

    return { video, audio };
  };

  const toNullableNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const normalizeCandidate = (raw, isVideo) => {
    if (!raw || typeof raw !== 'object' || !isHttpsUrl(raw.url)) return null;
    return {
      url: raw.url,
      width: toNullableNum(raw.width),
      height: toNullableNum(raw.height),
      bitrate: isVideo ? toNullableNum(raw.bitrate ?? raw.bandwidth) : toNullableNum(raw.bitrate),
    };
  };

  const sortCandidates = (list) => {
    list.sort((a, b) => {
      const areaA = (a.width || 0) * (a.height || 0);
      const areaB = (b.width || 0) * (b.height || 0);
      if (areaB !== areaA) return areaB - areaA;
      return (b.bitrate || 0) - (a.bitrate || 0);
    });
    return list;
  };

  const extractNodeMedia = (node) => {
    const out = [];
    const seenUrls = new Set();
    const videoUrls = new Set();
    let audioUrl = null;
    const pushRaw = (arr, isVideo) => {
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i += 1) {
        const cand = normalizeCandidate(arr[i], isVideo);
        if (!cand || seenUrls.has(cand.url)) continue;
        seenUrls.add(cand.url);
        if (isVideo) videoUrls.add(cand.url);
        out.push(cand);
      }
    };
    pushRaw(node.video_versions, true);
    if (typeof node.video_dash_manifest === 'string' && node.video_dash_manifest.trim()) {
      const dash = extractDashStreams(node.video_dash_manifest);
      audioUrl = dash.audio.length ? dash.audio[0].url : null;
      if (dash.video.length) {
        pushRaw(dash.video, true);
      }
      if (audioUrl) {
        for (let i = 0; i < out.length; i += 1) {
          if (videoUrls.has(out[i].url)) {
            out[i].audioUrl = audioUrl;
          }
        }
      }
    }
    if (node.image_versions2 && Array.isArray(node.image_versions2.candidates)) {
      pushRaw(node.image_versions2.candidates, false);
    }
    return { candidates: sortCandidates(out), audioUrl };
  };

  const extractNodeCandidates = (node) => extractNodeMedia(node).candidates;

  const extractMediaVersions = (root) => {
    const results = [];
    if (!root || typeof root !== 'object') return results;
    const visited = new WeakSet();
    let count = 0;

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          walk(node[i], depth + 1);
        }
        return;
      }

      const hasDash = typeof node.video_dash_manifest === 'string' && node.video_dash_manifest.trim().length > 0;
      const hasMediaArrays = Array.isArray(node.video_versions)
        || (node.image_versions2 && Array.isArray(node.image_versions2.candidates))
        || hasDash;
      if (hasMediaArrays) {
        const mediaId = node.code || node.id || node.pk || node.media_id || '';
        const { candidates, audioUrl: topAudioUrl } = extractNodeMedia(node);
        if (mediaId && candidates.length) {
          const entry = { mediaId: String(mediaId), candidates };
          if (topAudioUrl) entry.audioUrl = topAudioUrl;
          results.push(entry);
        }
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, depth + 1);
      }
    };

    walk(root, 0);
    return results;
  };

  const isSponsoredNode = (node) => {
    if (!node || typeof node !== 'object') return false;
    if (node.is_sponsored === true) return true;
    if (typeof node.ad_id === 'string' && node.ad_id.trim().length > 0) return true;
    if (typeof node.ad_id === 'number' && Number.isFinite(node.ad_id) && node.ad_id > 0) return true;
    if (node.sponsored_data) return true;
    if (node.injected && node.injected.is_ad_label) return true;
    return false;
  };

  const extractFriendshipStatus = (root) => {
    const results = [];
    if (!root || typeof root !== 'object') return results;
    const seenUsers = new Set();
    const visited = new WeakSet();
    let count = 0;

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          walk(node[i], depth + 1);
        }
        return;
      }

      const fs = node.friendship_status;
      if (typeof node.username === 'string' && node.username.trim() && fs && typeof fs === 'object') {
        const hasFollowedBy = typeof fs.followed_by === 'boolean';
        const hasFollowing = typeof fs.following === 'boolean';
        if (hasFollowedBy || hasFollowing) {
          const uname = node.username.trim().toLowerCase();
          if (!seenUsers.has(uname)) {
            seenUsers.add(uname);
            results.push({
              username: uname,
              followedBy: hasFollowedBy ? fs.followed_by : null,
              following: hasFollowing ? fs.following : null,
            });
          }
        }
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, depth + 1);
      }
    };

    walk(root, 0);
    return results;
  };

  const normalizeTimestampMs = (raw) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return Date.now();
    if (num >= 1e14) return Math.floor(num / 1000); // IG microseconds -> ms
    if (num < 1e11) return Math.floor(num * 1000); // Unix seconds -> ms
    return Math.floor(num);
  };

  const collectHttpsUrls = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    const media = node.media || node.visual_media?.media || node.voice_media?.media || node.animated_media?.images?.fixed_height || null;
    if (media && typeof media === 'object') {
      if (isHttpsUrl(media.url) && out.length < MAX_RETAINED_MEDIA_URLS && !out.includes(media.url)) {
        out.push(media.url);
      }
      const cands = extractNodeCandidates(media);
      if (cands.length && out.length < MAX_RETAINED_MEDIA_URLS && !out.includes(cands[0].url)) {
        out.push(cands[0].url);
      }
    }
    if (Array.isArray(node.video_versions) || Array.isArray(node.image_versions2?.candidates)) {
      const cands = extractNodeCandidates(node);
      if (cands.length && out.length < MAX_RETAINED_MEDIA_URLS && !out.includes(cands[0].url)) {
        out.push(cands[0].url);
      }
    }
    return out;
  };

  const clampStr = (v, maxLen) => {
    const s = v == null ? '' : String(v);
    return s.length > maxLen ? s.slice(0, maxLen) : s;
  };

  const safeParseJson = (val) => {
    if (typeof val !== 'string') return val;
    const trimmed = val.trim();
    if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return null;
    try { return JSON.parse(trimmed); } catch { return null; }
  };

  const extractDmMessages = (payload) => {
    const parsed = safeParseJson(payload);
    if (!parsed || typeof parsed !== 'object') return [];
    const out = [];
    const seenIds = new Set();
    const visited = new WeakSet();
    let count = 0;

    const pushItem = (item, fallbackThreadId) => {
      if (!item || typeof item !== 'object') return;
      const rawId = item.item_id ?? item.message_id ?? item.id;
      if (!rawId) return;
      const id = clampStr(rawId, MAX_RETAINED_FIELD_CHARS).trim();
      if (!id || seenIds.has(id)) return;

      const text = clampStr(item.text ?? item.message ?? item.caption ?? '', MAX_RETAINED_TEXT_CHARS);
      const mediaUrls = collectHttpsUrls(item, []);
      if (!text && !mediaUrls.length && !item.item_type) return;

      const threadId = clampStr(item.thread_id ?? fallbackThreadId ?? 'unknown', MAX_RETAINED_FIELD_CHARS);
      const sender = clampStr(item.username ?? item.sender?.username ?? item.user_id ?? item.sender_id ?? 'unknown', MAX_RETAINED_FIELD_CHARS);
      const originalTs = normalizeTimestampMs(item.timestamp ?? item.created_at ?? item.sent_at);

      seenIds.add(id);
      out.push({ id, threadId, sender, text, mediaUrls, originalTs });
    };

    const walk = (node, threadId, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          const el = node[i];
          if (typeof el === 'string') {
            const inner = safeParseJson(el);
            if (inner) walk(inner, threadId, depth + 1);
          } else {
            walk(el, threadId, depth + 1);
          }
        }
        return;
      }

      const nextThread = node.thread_id ? String(node.thread_id) : threadId;
      if (Array.isArray(node.items)) {
        for (let i = 0; i < node.items.length; i += 1) {
          pushItem(node.items[i], nextThread);
        }
      }
      if (node.item_id && (node.text !== undefined || node.item_type || node.visual_media || node.media)) {
        pushItem(node, nextThread);
      }
      if (typeof node.value === 'string') {
        const inner = safeParseJson(node.value);
        if (inner) walk(inner, nextThread, depth + 1);
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const k = keys[i];
        if (k === 'items') continue;
        const val = node[k];
        if (val && typeof val === 'object') walk(val, nextThread, depth + 1);
      }
    };

    walk(parsed, '', 0);
    return out;
  };

  const extractUnsendEvents = (payload) => {
    const parsed = safeParseJson(payload);
    if (!parsed || typeof parsed !== 'object') return [];
    const out = [];
    const seen = new Set();
    const visited = new WeakSet();
    let count = 0;

    const pushEvent = (threadId, id) => {
      if (!id) return;
      const cleanId = clampStr(id, MAX_RETAINED_FIELD_CHARS).trim();
      const cleanTid = clampStr(threadId || 'unknown', MAX_RETAINED_FIELD_CHARS).trim();
      if (!cleanId) return;
      const key = `${cleanTid}::${cleanId}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ threadId: cleanTid, id: cleanId });
    };

    const walk = (node, threadId, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          const el = node[i];
          if (typeof el === 'string') {
            const inner = safeParseJson(el);
            if (inner) walk(inner, threadId, depth + 1);
          } else {
            walk(el, threadId, depth + 1);
          }
        }
        return;
      }

      const nextThread = node.thread_id ? String(node.thread_id) : threadId;

      if (node.op === 'remove' && typeof node.path === 'string') {
        const m = RE_REMOVE_PATH.exec(node.path);
        if (m) pushEvent(m[1], m[2]);
      }

      const actionStr = String(node.action || node.event || '').toLowerCase();
      if (actionStr === 'item_removed' || actionStr === 'unsend' || actionStr === 'message_unsent') {
        pushEvent(nextThread, node.item_id ?? node.message_id ?? node.id);
      }

      if (Array.isArray(node.deleted_item_ids)) {
        for (let i = 0; i < node.deleted_item_ids.length; i += 1) {
          pushEvent(nextThread, node.deleted_item_ids[i]);
        }
      }

      if (typeof node.value === 'string') {
        const inner = safeParseJson(node.value);
        if (inner) walk(inner, nextThread, depth + 1);
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, nextThread, depth + 1);
      }
    };

    walk(parsed, '', 0);
    return out;
  };

  const getStealthCfg = () => {
    try {
      return RocketCore.settingsSync?.get?.()?.profile?.stealth || {};
    } catch {
      return {};
    }
  };

  const syncPersistedOverrides = (settings) => {
    try {
      const cfg = settings?.profile?.stealth || getStealthCfg();
      const nextSeen = !!cfg.dmHideSeen;
      const nextTyping = !!cfg.dmHideTyping;
      if (lastPersistedDm.dmHideSeen !== null && lastPersistedDm.dmHideSeen !== nextSeen) {
        dmSessionOverrides.dmHideSeen = null;
      }
      if (lastPersistedDm.dmHideTyping !== null && lastPersistedDm.dmHideTyping !== nextTyping) {
        dmSessionOverrides.dmHideTyping = null;
      }
      lastPersistedDm.dmHideSeen = nextSeen;
      lastPersistedDm.dmHideTyping = nextTyping;
    } catch {
      // Ignore settings sync errors.
    }
  };

  const ensureSettingsResetSubscription = () => {
    if (settingsResetSubscribed) return;
    if (typeof RocketCore.settingsSync?.onChange !== 'function') return;
    settingsResetSubscribed = true;
    const initial = getStealthCfg();
    lastPersistedDm = {
      dmHideSeen: !!initial.dmHideSeen,
      dmHideTyping: !!initial.dmHideTyping,
    };
    try {
      RocketCore.settingsSync.onChange((settings) => syncPersistedOverrides(settings));
    } catch {
      settingsResetSubscribed = false;
    }
  };

  const getEffectiveDmStealth = () => {
    ensureSettingsResetSubscription();
    const cfg = getStealthCfg();
    return {
      dmHideSeen: dmSessionOverrides.dmHideSeen !== null ? dmSessionOverrides.dmHideSeen : !!cfg.dmHideSeen,
      dmHideTyping: dmSessionOverrides.dmHideTyping !== null ? dmSessionOverrides.dmHideTyping : !!cfg.dmHideTyping,
      dmRetainDeleted: !!cfg.dmRetainDeleted,
      dmExclude: Array.isArray(cfg.dmExclude) ? cfg.dmExclude : [],
    };
  };

  const setDmSessionOverride = (patch) => {
    ensureSettingsResetSubscription();
    if (!patch || typeof patch !== 'object') return getEffectiveDmStealth();
    if ('dmHideSeen' in patch) {
      dmSessionOverrides.dmHideSeen = patch.dmHideSeen === null ? null : !!patch.dmHideSeen;
    }
    if ('dmHideTyping' in patch) {
      dmSessionOverrides.dmHideTyping = patch.dmHideTyping === null ? null : !!patch.dmHideTyping;
    }
    return getEffectiveDmStealth();
  };

  const getDmSessionOverrides = () => ({
    dmHideSeen: dmSessionOverrides.dmHideSeen,
    dmHideTyping: dmSessionOverrides.dmHideTyping,
  });

  const registerDmThreadUser = (threadId, username) => {
    if (!threadId || !username) return false;
    const tid = clampStr(threadId, MAX_RETAINED_FIELD_CHARS).trim();
    const uname = String(username).trim().replace(/^@/, '').toLowerCase();
    if (!tid || tid === 'unknown' || !uname || uname === 'unknown' || RE_NUMERIC_ID.test(uname)) {
      return false;
    }
    setMapBounded(dmThreadUsers, tid, uname, MAX_DM_THREAD_USERS);
    return true;
  };

  const getDmThreadUser = (threadId) => {
    if (!threadId) return '';
    return dmThreadUsers.get(String(threadId).trim()) || '';
  };

  const collectDmThreadUsers = (root) => {
    if (!root || typeof root !== 'object') return;
    const visited = new WeakSet();
    let count = 0;

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          walk(node[i], depth + 1);
        }
        return;
      }

      const tid = node.thread_id || node.threadId;
      if (tid) {
        if (typeof node.username === 'string') registerDmThreadUser(tid, node.username);
        if (node.inviter && typeof node.inviter.username === 'string') {
          registerDmThreadUser(tid, node.inviter.username);
        }
        if (Array.isArray(node.users) && node.users.length === 1 && typeof node.users[0]?.username === 'string') {
          registerDmThreadUser(tid, node.users[0].username);
        }
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, depth + 1);
      }
    };

    walk(root, 0);
  };

  const extractThreadIds = (url, bodyStr) => {
    const ids = new Set();
    const u = url == null ? '' : String(url);
    const b = bodyStr == null ? '' : String(bodyStr);

    const pathMatch = RE_THREAD_PATH.exec(u);
    if (pathMatch && pathMatch[1]) ids.add(pathMatch[1]);

    const scan = `${u}\n${b}`;
    RE_THREAD_ID_PARAM.lastIndex = 0;
    let m;
    while ((m = RE_THREAD_ID_PARAM.exec(scan)) !== null) {
      if (m[1]) ids.add(m[1]);
      if (ids.size >= 16) break;
    }

    // Only fall back to the active page thread ID when the request itself does not specify one.
    if (!ids.size) {
      const p = location?.pathname || '';
      const webMatch = RE_DIRECT_WEB_THREAD.exec(p);
      if (webMatch && webMatch[1]) ids.add(webMatch[1]);
    }
    return ids;
  };

  const isExcluded = (excludeListOrKind, url, bodyStr, explicitKind) => {
    const kind = (excludeListOrKind === 'dm' || excludeListOrKind === 'story')
      ? excludeListOrKind
      : (explicitKind || '');
    let excludeList;
    if (Array.isArray(excludeListOrKind)) {
      excludeList = excludeListOrKind;
    } else if (kind === 'dm') {
      excludeList = getEffectiveDmStealth().dmExclude;
    } else if (kind === 'story') {
      const cfg = getStealthCfg();
      excludeList = Array.isArray(cfg.storiesExclude) ? cfg.storiesExclude : [];
    } else {
      return false;
    }
    if (!Array.isArray(excludeList) || !excludeList.length) return false;

    const storyMatch = RE_STORY_PATH_USER.exec(location?.pathname || '');
    const hay = `${url || ''}\n${bodyStr || ''}\n${storyMatch ? storyMatch[1] : ''}\n${location?.pathname || ''}`.toLowerCase();
    const normalized = [];
    for (let i = 0; i < excludeList.length; i += 1) {
      const entry = String(excludeList[i] || '').trim().toLowerCase().replace(/^@/, '');
      if (entry) normalized.push(entry);
    }
    if (!normalized.length) return false;

    for (let i = 0; i < normalized.length; i += 1) {
      if (hay.includes(normalized[i])) return true;
    }

    if (kind === 'dm' || (kind === '' && RE_THREAD_PATH.test(String(url || '')))) {
      const tids = extractThreadIds(url, bodyStr);
      for (const tid of tids) {
        const mappedUser = dmThreadUsers.get(tid);
        if (mappedUser && normalized.includes(mappedUser)) return true;
      }
    }
    return false;
  };

  const storeDmMessage = (msg) => {
    if (!msg || !msg.id) return;
    const tid = msg.threadId || 'unknown';
    let tMap = dmThreadMap.get(tid);
    if (!tMap) {
      tMap = new Map();
      dmThreadMap.set(tid, tMap);
    }
    if (tMap.has(msg.id)) {
      tMap.delete(msg.id);
      dmTotalCount = Math.max(0, dmTotalCount - 1);
    }
    tMap.set(msg.id, msg);
    dmTotalCount += 1;

    while (tMap.size > MAX_DM_MSGS_PER_THREAD) {
      const oldestId = tMap.keys().next().value;
      if (oldestId === undefined) break;
      tMap.delete(oldestId);
      dmTotalCount = Math.max(0, dmTotalCount - 1);
    }
    while (dmTotalCount > MAX_DM_MSGS_TOTAL && dmThreadMap.size > 0) {
      const firstTid = dmThreadMap.keys().next().value;
      const firstMap = dmThreadMap.get(firstTid);
      if (!firstMap || !firstMap.size) {
        dmThreadMap.delete(firstTid);
        continue;
      }
      const oldestId = firstMap.keys().next().value;
      firstMap.delete(oldestId);
      dmTotalCount = Math.max(0, dmTotalCount - 1);
      if (!firstMap.size) dmThreadMap.delete(firstTid);
    }
  };

  const lookupDmMessage = (threadId, id) => {
    if (!id) return null;
    if (threadId && dmThreadMap.has(threadId)) {
      const hit = dmThreadMap.get(threadId).get(id);
      if (hit) return hit;
    }
    for (const tMap of dmThreadMap.values()) {
      const hit = tMap.get(id);
      if (hit) return hit;
    }
    return null;
  };

  const dispatchRetainedEvent = (record) => {
    try {
      if (typeof CustomEvent === 'function' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('rocket:dm-retained', { detail: record }));
      }
    } catch {
      // Ignore event dispatch failure.
    }
  };

  const handleUnsendEvent = (ev) => {
    if (!ev || !ev.id) return;
    if (!getStealthCfg().dmRetainDeleted) return;
    const found = lookupDmMessage(ev.threadId, ev.id);
    if (!found) return;

    const record = {
      id: clampStr(found.id, MAX_RETAINED_FIELD_CHARS),
      threadId: clampStr(found.threadId || ev.threadId || 'unknown', MAX_RETAINED_FIELD_CHARS),
      sender: clampStr(found.sender || 'unknown', MAX_RETAINED_FIELD_CHARS),
      text: clampStr(found.text || '', MAX_RETAINED_TEXT_CHARS),
      mediaUrls: Array.isArray(found.mediaUrls) ? found.mediaUrls.filter(isHttpsUrl).slice(0, MAX_RETAINED_MEDIA_URLS) : [],
      originalTs: found.originalTs || Date.now(),
      unsentAt: Date.now(),
    };

    const hasExplicitNoTauri = typeof RocketCore.ipc?.hasTauri === 'function'
      && RocketCore.ipc.hasTauri() === false;
    if (hasExplicitNoTauri || typeof RocketCore.ipc?.invoke !== 'function') {
      dispatchRetainedEvent(record);
      return;
    }

    try {
      Promise.resolve()
        .then(() => RocketCore.ipc.invoke('retain_dm_message', {
          accountId: ACCOUNT_ID,
          msg: record,
        }))
        .then(() => dispatchRetainedEvent(record))
        .catch(() => {
          // Do not display a retained card if persistence failed.
        });
    } catch {
      // Never break host app on IPC errors.
    }
  };

  const collectSponsoredIds = (root) => {
    if (!root || typeof root !== 'object') return;
    const visited = new WeakSet();
    let count = 0;

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          walk(node[i], depth + 1);
        }
        return;
      }

      if (isSponsoredNode(node)) {
        if (node.code) addSetBounded(blockedAdIds, node.code, MAX_BLOCKED_ADS);
        if (node.id) addSetBounded(blockedAdIds, node.id, MAX_BLOCKED_ADS);
        if (node.pk) addSetBounded(blockedAdIds, node.pk, MAX_BLOCKED_ADS);
        if (node.ad_id) addSetBounded(blockedAdIds, node.ad_id, MAX_BLOCKED_ADS);
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, depth + 1);
      }
    };

    walk(root, 0);
  };

  const storeMediaKeys = (root) => {
    if (!root || typeof root !== 'object') return;
    const visited = new WeakSet();
    let count = 0;

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || count >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      count += 1;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && count < MAX_WALK_NODES; i += 1) {
          walk(node[i], depth + 1);
        }
        return;
      }

      const hasDash = typeof node.video_dash_manifest === 'string' && node.video_dash_manifest.trim().length > 0;
      const hasMediaArrays = Array.isArray(node.video_versions)
        || (node.image_versions2 && Array.isArray(node.image_versions2.candidates))
        || hasDash;
      if (hasMediaArrays) {
        const { candidates, audioUrl: topAudioUrl } = extractNodeMedia(node);
        if (candidates.length) {
          if (node.code) setMapBounded(mediaCache, String(node.code), candidates, MAX_MEDIA_CACHE);
          if (node.id) setMapBounded(mediaCache, String(node.id), candidates, MAX_MEDIA_CACHE);
          if (node.pk) setMapBounded(mediaCache, String(node.pk), candidates, MAX_MEDIA_CACHE);
          if (node.media_id) setMapBounded(mediaCache, String(node.media_id), candidates, MAX_MEDIA_CACHE);
        }
        if (topAudioUrl) {
          if (node.code) setMapBounded(audioCache, String(node.code), topAudioUrl, MAX_AUDIO_CACHE);
          if (node.id) setMapBounded(audioCache, String(node.id), topAudioUrl, MAX_AUDIO_CACHE);
          if (node.pk) setMapBounded(audioCache, String(node.pk), topAudioUrl, MAX_AUDIO_CACHE);
          if (node.media_id) setMapBounded(audioCache, String(node.media_id), topAudioUrl, MAX_AUDIO_CACHE);
        }
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length && count < MAX_WALK_NODES; i += 1) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') walk(val, depth + 1);
      }
    };

    walk(root, 0);
  };

  const getSelfUsername = () => {
    try {
      const fromAccounts = window.__RocketAccounts;
      if (fromAccounts) {
        if (typeof fromAccounts.currentUsername === 'string' && fromAccounts.currentUsername.trim()) {
          return fromAccounts.currentUsername.trim().replace(/^@/, '').toLowerCase();
        }
        if (Array.isArray(fromAccounts.items)) {
          const hit = fromAccounts.items.find((a) => Number(a?.id) === ACCOUNT_ID);
          if (hit && typeof hit.username === 'string' && hit.username.trim()) {
            return hit.username.trim().replace(/^@/, '').toLowerCase();
          }
        }
      }
      if (typeof RocketCore.getCurrentUsername === 'function') {
        const u = RocketCore.getCurrentUsername();
        if (typeof u === 'string' && u.trim()) return u.trim().replace(/^@/, '').toLowerCase();
      }
      const cfg = RocketCore.settingsSync?.get?.();
      const fromSettings = cfg?.username || cfg?.accountUsername;
      if (typeof fromSettings === 'string' && fromSettings.trim()) {
        return fromSettings.trim().replace(/^@/, '').toLowerCase();
      }
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        const ls = localStorage.getItem('rk-me');
        if (typeof ls === 'string' && ls.trim()) return ls.trim().replace(/^@/, '').toLowerCase();
      }
    } catch {
      // Ignore storage/property read errors.
    }
    return '';
  };

  const ingestPayload = (rawPayload) => {
    try {
      const data = typeof rawPayload === 'string' ? safeParseJson(rawPayload) : rawPayload;
      if (!data || typeof data !== 'object') return;

      storeMediaKeys(data);
      collectSponsoredIds(data);

      const friendships = extractFriendshipStatus(data);
      for (let i = 0; i < friendships.length; i += 1) {
        const f = friendships[i];
        setMapBounded(friendshipCache, f.username, {
          followedBy: f.followedBy,
          following: f.following,
        }, MAX_FRIENDSHIP_CACHE);
      }

      collectDmThreadUsers(data);
      const selfUser = getSelfUsername();
      const msgs = extractDmMessages(data);
      for (let i = 0; i < msgs.length; i += 1) {
        const tid = msgs[i].threadId;
        const sender = String(msgs[i].sender || '').trim().replace(/^@/, '').toLowerCase();
        const isSelfEcho = !!(selfUser && sender && sender === selfUser);
        if (!isSelfEcho && tid && !getDmThreadUser(tid)) {
          registerDmThreadUser(tid, msgs[i].sender);
        }
        storeDmMessage(msgs[i]);
      }

      const unsends = extractUnsendEvents(data);
      for (let i = 0; i < unsends.length; i += 1) {
        handleUnsendEvent(unsends[i]);
      }
    } catch {
      // Defensive: unknown payloads pass through untouched.
    }
  };

  const shouldBlockOutgoing = (url, body) => {
    try {
      const cfg = getStealthCfg();
      const dmCfg = getEffectiveDmStealth();
      const bodyStr = bodyToString(body);

      if (cfg.storiesHideSeen && isStorySeenRequest(url, bodyStr)) {
        if (!isExcluded(cfg.storiesExclude, url, bodyStr, 'story') && !consumeAllowOnce(url, bodyStr)) {
          return 'story-seen';
        }
      }

      if (dmCfg.dmHideSeen && isDmSeenRequest(url, bodyStr)) {
        if (!isExcluded(dmCfg.dmExclude, url, bodyStr, 'dm') && !consumeAllowOnce(url, bodyStr)) {
          return 'dm-seen';
        }
      }

      if (dmCfg.dmHideTyping && isDmTypingPayload(bodyStr || url)) {
        if (!isExcluded(dmCfg.dmExclude, url, bodyStr, 'dm')) {
          return 'dm-typing';
        }
      }
    } catch {
      return null;
    }
    return null;
  };

  const makeSyntheticOkResponse = () => {
    try {
      return new Response('{"status":"ok"}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } catch {
      return {
        ok: true,
        status: 200,
        clone() { return this; },
        text: () => Promise.resolve('{"status":"ok"}'),
        json: () => Promise.resolve({ status: 'ok' }),
      };
    }
  };

  const getHeader = (res, name) => {
    try {
      const headers = res && res.headers;
      if (!headers) return '';
      if (typeof headers.get === 'function') return String(headers.get(name) || '');
      return '';
    } catch {
      return '';
    }
  };

  let hooksInstalled = !!(window.__RocketStealth && window.__RocketStealth.__hooked);

  const installHooks = () => {
    if (hooksInstalled) return;
    hooksInstalled = true;

    // 1. Wrap window.fetch
    try {
      if (typeof window.fetch === 'function') {
        const origFetch = window.fetch;
        window.fetch = function (input, init) {
          const callArgs = arguments;
          const self = this;
          const forwardFetch = () => {
            const promise = origFetch.apply(self, callArgs);
            try {
              if (promise && typeof promise.then === 'function') {
                promise.then((res) => {
                  try {
                    if (!res || typeof res.clone !== 'function') return;
                    const ct = getHeader(res, 'content-type').toLowerCase();
                    if (ct && !ct.includes('json') && !ct.includes('text')) return;
                    res.clone().text().then((txt) => {
                      if (txt && txt.length < 4 * 1024 * 1024) ingestPayload(txt);
                    }).catch(() => {});
                  } catch {
                    // Ignore clone/read errors.
                  }
                }).catch(() => {});
              }
            } catch {
              // Never disrupt fetch return value.
            }
            return promise;
          };

          try {
            const url = typeof input === 'string'
              ? input
              : (input && typeof input.url === 'string' ? input.url : String(input || ''));
            const body = init && init.body !== undefined ? init.body : undefined;
            if (shouldBlockOutgoing(url, body)) {
              return Promise.resolve(makeSyntheticOkResponse());
            }
            if (
              body === undefined
              && input
              && typeof input === 'object'
              && typeof input.clone === 'function'
              && typeof input.method === 'string'
              && !/^(GET|HEAD)$/i.test(input.method)
            ) {
              return input.clone().text().then((reqBody) => {
                if (shouldBlockOutgoing(url, reqBody)) {
                  return makeSyntheticOkResponse();
                }
                return forwardFetch();
              }, () => forwardFetch());
            }
          } catch {
            // Fall through to native fetch.
          }

          return forwardFetch();
        };
      }
    } catch {
      // Ignore fetch hook errors.
    }

    // 2. Wrap XMLHttpRequest
    try {
      if (typeof XMLHttpRequest === 'function' && XMLHttpRequest.prototype) {
        const xhrMeta = new WeakMap();
        const origOpen = XMLHttpRequest.prototype.open;
        const origSend = XMLHttpRequest.prototype.send;

        if (typeof origOpen === 'function') {
          XMLHttpRequest.prototype.open = function (method, url) {
            try {
              xhrMeta.set(this, { method: String(method || 'GET'), url: String(url || '') });
            } catch {
              // Ignore metadata failure.
            }
            return origOpen.apply(this, arguments);
          };
        }

        if (typeof origSend === 'function') {
          XMLHttpRequest.prototype.send = function (body) {
            try {
              const meta = xhrMeta.get(this) || { url: '' };
              if (shouldBlockOutgoing(meta.url, body)) {
                const self = this;
                setTimeout(() => {
                  try {
                    Object.defineProperty(self, 'readyState', { value: 4, configurable: true });
                    Object.defineProperty(self, 'status', { value: 200, configurable: true });
                    Object.defineProperty(self, 'responseText', { value: '{"status":"ok"}', configurable: true });
                    Object.defineProperty(self, 'response', { value: '{"status":"ok"}', configurable: true });
                  } catch {
                    // Best-effort simulated XHR state.
                  }
                  try {
                    const canDispatch = typeof self.dispatchEvent === 'function' && typeof Event === 'function';
                    if (canDispatch) {
                      self.dispatchEvent(new Event('readystatechange'));
                      self.dispatchEvent(new Event('load'));
                      self.dispatchEvent(new Event('loadend'));
                    } else {
                      if (typeof self.onreadystatechange === 'function') self.onreadystatechange({ type: 'readystatechange' });
                      if (typeof self.onload === 'function') self.onload({ type: 'load' });
                      if (typeof self.onloadend === 'function') self.onloadend({ type: 'loadend' });
                    }
                  } catch {
                    // Ignore listener errors.
                  }
                }, 0);
                return;
              }
              this.addEventListener('load', () => {
                try {
                  const text = typeof this.responseText === 'string' ? this.responseText : '';
                  if (text && text.length < 4 * 1024 * 1024) ingestPayload(text);
                } catch {
                  // Ignore response inspection errors (e.g. non-text responseType).
                }
              });
            } catch {
              // Fall through to native send.
            }
            return origSend.apply(this, arguments);
          };
        }
      }
    } catch {
      // Ignore XHR hook errors.
    }

    // 3. Wrap WebSocket
    try {
      if (typeof WebSocket === 'function' && WebSocket.prototype) {
        const origWsSend = WebSocket.prototype.send;
        const trackedSockets = new WeakSet();

        const attachIncoming = (ws) => {
          if (!ws || trackedSockets.has(ws) || typeof ws.addEventListener !== 'function') return;
          trackedSockets.add(ws);
          try {
            ws.addEventListener('message', (evt) => {
              try {
                const data = evt && evt.data;
                if (typeof data === 'string') {
                  ingestPayload(data);
                } else if (data instanceof ArrayBuffer || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(data))) {
                  const text = bodyToString(data);
                  if (text) ingestPayload(text);
                }
              } catch {
                // Ignore malformed socket frames.
              }
            });
          } catch {
            // Ignore listener attachment errors.
          }
        };

        if (typeof origWsSend === 'function') {
          WebSocket.prototype.send = function (data) {
            attachIncoming(this);
            try {
              const dmCfg = getEffectiveDmStealth();
              const text = bodyToString(data);
              if (dmCfg.dmHideTyping && isDmTypingPayload(text)) {
                if (!isExcluded(dmCfg.dmExclude, this.url || '', text, 'dm')) return;
              }
              if (dmCfg.dmHideSeen && isDmSeenRequest(this.url || '', text)) {
                if (!isExcluded(dmCfg.dmExclude, this.url || '', text, 'dm') && !consumeAllowOnce(this.url || '', text)) {
                  return;
                }
              }
            } catch {
              // Pass through on error.
            }
            return origWsSend.apply(this, arguments);
          };
        }

        const origAddEventListener = WebSocket.prototype.addEventListener;
        if (typeof origAddEventListener === 'function') {
          WebSocket.prototype.addEventListener = function () {
            if (!trackedSockets.has(this)) {
              trackedSockets.add(this);
              origAddEventListener.call(this, 'message', (evt) => {
                try {
                  const data = evt && evt.data;
                  if (typeof data === 'string') {
                    ingestPayload(data);
                  } else if (data instanceof ArrayBuffer || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(data))) {
                    const text = bodyToString(data);
                    if (text) ingestPayload(text);
                  }
                } catch {
                  // Ignore malformed socket frames.
                }
              });
            }
            return origAddEventListener.apply(this, arguments);
          };
        }

        const onMsgDesc = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
        if (onMsgDesc && onMsgDesc.configurable && typeof onMsgDesc.set === 'function') {
          Object.defineProperty(WebSocket.prototype, 'onmessage', {
            configurable: true,
            enumerable: onMsgDesc.enumerable,
            get: onMsgDesc.get,
            set(handler) {
              attachIncoming(this);
              return onMsgDesc.set.call(this, handler);
            },
          });
        }
      }
    } catch {
      // Ignore WebSocket hook errors.
    }
  };

  window.__RocketStealth = {
    __hooked: true,
    isStorySeenRequest,
    isDmSeenRequest,
    isDmTypingPayload,
    extractDashStreams,
    extractMediaVersions,
    isSponsoredNode,
    extractFriendshipStatus,
    extractDmMessages,
    extractUnsendEvents,
    consumeAllowOnce,
    isExcluded,
    registerDmThreadUser,
    getDmThreadUser,
    getEffectiveDmStealth,
    setDmSessionOverride,
    getDmSessionOverrides,
    ingestPayload,
    getRetainedCacheSize: () => dmTotalCount,
    resetCaches: () => {
      mediaCache.clear();
      audioCache.clear();
      friendshipCache.clear();
      blockedAdIds.clear();
      dmThreadMap.clear();
      dmThreadUsers.clear();
      dmTotalCount = 0;
      dmSessionOverrides.dmHideSeen = null;
      dmSessionOverrides.dmHideTyping = null;
      allowOnceSeen.clear();
    },
  };

  ensureSettingsResetSubscription();
  installHooks();
};
