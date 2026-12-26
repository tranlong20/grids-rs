(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;
  if (window.__gridview?.__ready) return;

  // --- Pre-compiled constants & regexes (zero per-call regex allocation) ---
  const RESERVED = new Set([
    'explore', 'reels', 'direct', 'accounts', 'notifications', 'stories',
    'p', 'reel', 'tv', 'about', 'legal', 'privacy', 'terms', 'press',
    'api', 'developer', 'directory', 'challenge', 'oauth', 'session',
  ]);
  const LAYOUTS = [['square', 'Vuông'], ['brief', 'Gọn'], ['vertical', 'Dọc'], ['horizontal', 'Ngang']];
  const LAYOUT_IDS = new Set(LAYOUTS.map((l) => l[0]));
  const MAX_AUTO_STALLS = 8;
  const MAX_CACHE_ITEMS = 120;
  const MAX_MEMORY_ITEMS = 320;

  const RE_IG_HOST = /(^|\.)instagram\.com$/;
  const RE_USER_PATH = /^\/([\w.]{1,30})\/?$/;
  const RE_SHORTCODE = /\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/;
  const RE_POST_DETAIL = /^\/(?:p|reel|tv)\//;
  const RE_VALID_USER = /^[\w.]{1,30}$/;
  const RE_EN_ALT_USER = /^([\w.]{2,30})['’]s\s+(?:profile|story)/i;
  const RE_VI_ALT_USER = /(?:của|Tin của)\s+([\w.]{2,30})(?![\p{L}\p{N}_])/iu;
  const RE_EN_ARIA_USER = /Story by\s+([\w.]{2,30})(?![\p{L}\p{N}_])/iu;
  const RE_VI_STOP = /^(bạn|người|chưa|mình|tôi)$/i;
  const RE_AVATAR_ALT = /profile picture|Ảnh đại diện/i;
  const RE_STORY_HINT = /story|tin của/i;
  const RE_STORIES_HREF = /\/stories\/([\w.]+)\//;
  const RE_CREATE_LABEL = 'svg[aria-label="New post"],svg[aria-label="Bài viết mới"],svg[aria-label="Create"],svg[aria-label="Tạo"]';
  const RE_PROFILE_LABEL = /^(Profile|Trang cá nhân)$/i;
  const RE_CAROUSEL = '[aria-label*="Next"],[aria-label*="Tiếp"],[aria-label*="Carousel"],svg[aria-label*="Carousel"]';
  const RE_POST_BTN = /^(Post|Đăng)$/i;
  const RE_MSG_PILL = /^(?:\d+\+?\s*)?(?:Tin nhắn|Messages)(?:\s*\(?\d+\+?\)?)?$/i;
  const RE_SIDEBAR_LABEL = /^(Home|Trang chủ|Instagram|Search|Tìm kiếm|Reels|Explore|Khám phá)$/i;
  const RE_RGB = /rgba?\((\d+),\s*(\d+),\s*(\d+)/;
  const RE_EXACT_NUM = /^(\d[\d.,]*\s*(?:K|M|N|Tr)?)$/i;
  const RE_LIKES_LINE = /^(\d[\d.,]*\s*(?:K|M|N|Tr)?)\s*(?:lượt thích|likes?)$/i;
  const RE_EMBED_NUM = /(\d[\d.,]*\s*(?:K|M|N|Tr)?)\s*(?:lượt thích|likes?|bình luận|comments?|đăng lại|reposts?|chia sẻ|shares?)/i;
  const RE_LABEL_NUM = /(?:thích|like|bình luận|comment|đăng lại|repost|chia sẻ|share)\D{0,6}(\d[\d.,]*\s*(?:K|M|N|Tr)?)/i;
  const RE_ANY_NUM = /\d[\d.,]*\s*(?:K|M|N|Tr)?/i;
  const RE_INT = /^\d+$/;
  const RE_GROUPED_INT = /^\d{1,3}(?:([.,])\d{3})+$/;
  const RE_TIME_ONLY = /^\d+\s*(?:giờ|phút|ngày|tuần|giây|[hmwd])$/i;
  const RE_COMMENT_NOISE = /^(Trả lời|Reply|Xem bản dịch)$/i;
  const RE_UNLIKED_CHECK = /\bunlike\b|bỏ thích/i;
  const RE_SAVED_CHECK = /\b(remove|unsave|saved)\b|gỡ|bỏ lưu/i;
  const ACTION_PATTERNS = {
    like: /\b(like|unlike)\b|thích|bỏ thích|yêu thích/i,
    comment: /\bcomment\b|bình luận|trả lời/i,
    share: /\bshare\b|chia sẻ|gửi/i,
    repost: /\brepost\b|đăng lại/i,
    save: /\b(save|saved|unsave|remove)\b|lưu|gỡ|bỏ lưu/i,
  };

  // Official Lucide icon paths (https://github.com/lucide-icons/lucide, ISC license)
  const LUCIDE = {
    back: "<path d=\"m15 18-6-6 6-6\" />",
    next: "<path d=\"m9 18 6-6-6-6\" />",
    reload: "<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\" /> <path d=\"M21 3v5h-5\" />",
    home: "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /> <path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" />",
    explore: "<path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" />",
    reels: "<path d=\"m12.296 3.464 3.02 3.956\" /> <path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z\" /> <path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" /> <path d=\"m6.18 5.276 3.1 3.899\" />",
    messages: "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\" />",
    notifications: "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\" />",
    saved: "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\" />",
    places: "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\" /> <circle cx=\"12\" cy=\"10\" r=\"3\" />",
    profile: "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />",
    create: "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M8 12h8\" /> <path d=\"M12 8v8\" />",
    grid: "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />",
    minus: "<path d=\"M5 12h14\" />",
    plus: "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />",
    sun: "<circle cx=\"12\" cy=\"12\" r=\"4\" /> <path d=\"M12 2v2\" /> <path d=\"M12 20v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"m17.66 17.66 1.41 1.41\" /> <path d=\"M2 12h2\" /> <path d=\"M20 12h2\" /> <path d=\"m6.34 17.66-1.41 1.41\" /> <path d=\"m19.07 4.93-1.41 1.41\" />",
    moon: "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\" />",
    close: "<path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" />",
    download: "<path d=\"M12 15V3\" /> <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <path d=\"m7 10 5 5 5-5\" />",
    external: "<path d=\"M15 3h6v6\" /> <path d=\"M10 14 21 3\" /> <path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />",
    carousel: "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\" /> <path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\" /> <path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\" />",
    play: "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\" />",
    pause: "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\" /> <rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\" />",
    share: "<path d=\"M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z\" /> <path d=\"M20.7 3.3 9.34 14.66\" />",
    repost: "<path d=\"m2 9 3-3 3 3\" /> <path d=\"M13 18H7a2 2 0 0 1-2-2V6\" /> <path d=\"m22 15-3 3-3-3\" /> <path d=\"M11 6h6a2 2 0 0 1 2 2v10\" />",
    video: "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\" />",
    chevronDown: "<path d=\"m6 9 6 6 6-6\" />",
    check: "<path d=\"M20 6 9 17l-5-5\" />",
  };
  const iconCache = new Map();
  const icon = (name, px = 16, stroke = 1.7) => {
    const cacheKey = `${name}:${px}:${stroke}`;
    let tpl = iconCache.get(cacheKey);
    if (!tpl) {
      const wrap = document.createElement('div');
      const markup = LUCIDE[name] || '';
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('width', String(px));
      svg.setAttribute('height', String(px));
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', String(stroke));
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      // Parse static trusted Lucide primitives via DOMParser (CSP-safe without innerHTML)
      const doc = new DOMParser().parseFromString(`<svg xmlns="${ns}">${markup}</svg>`, 'image/svg+xml');
      const srcRoot = doc.documentElement;
      if (srcRoot && srcRoot.nodeName === 'svg') {
        for (const child of srcRoot.childNodes) {
          if (child.nodeType === 1) svg.appendChild(document.importNode(child, true));
        }
      }
      wrap.appendChild(svg);
      tpl = svg;
      iconCache.set(cacheKey, tpl);
    }
    return tpl.cloneNode(true);
  };

  // --- State ---
  const seen = new Set();
  const seenPosts = new Set();
  const stories = new Map();
  const items = [];

  let shell = null;
  let barEl = null;
  let navEl = null;
  let gridLayer = null;
  let grid = null;
  let viewer = null;
  let tray = null;
  let contextBar = null;
  let countEl = null;
  let moreBtn = null;
  let toggleBtn = null;
  let pauseBtn = null;
  let searchPop = null;
  let searchOutsideFn = null;
  let searchOutsideTimer = 0;
  let acctPop = null;
  let acctBtn = null;
  let acctOutsideFn = null;
  let acctOutsideTimer = 0;
  let accountsState = { current: 1, max: 9, items: [] };
  let observer = null;
  let collectRaf = 0;
  let collectTimer = 0;
  let safetyTimer = 0;
  let saveTimer = 0;
  let styled = false;
  let shellMode = 'none'; // 'grid' | 'page' | 'none'
  let lastPath = location.pathname;
  let gridPath = '';
  let savedScrollTop = 0;
  let size = 260;
  let current = 0;
  let lastLoadAt = 0;
  let lastCountAtLoad = 0;
  let stallCount = 0;
  let loadingMore = false;
  let reportedUser = '';
  let statsRuns = 0;
  let statsMutations = 0;
  let seekingArticle = false;
  let lastLikeError = '';
  const schemeQueue = [];
  let schemeTimer = 0;

  let dark = true;
  try { dark = localStorage.getItem('gridview-theme') !== 'light'; } catch {}
  let mode = 'square';
  try { const m = localStorage.getItem('gridview-layout'); if (LAYOUT_IDS.has(m)) mode = m; } catch {}
  let paused = false;
  try { paused = sessionStorage.getItem('gridview-paused') === '1'; } catch {}

  // --- Liquid Glass + Complementary Palette CSS (isolated via <div> + ARIA) ---
  const CSS = `
  .gv-vars{
    --gv-bg:#0c0e12;--gv-surface:#13161c;--gv-surface-raised:#1a1e26;
    --gv-text:#eef1f5;--gv-text-2:#bcc4d0;--gv-muted:#8a94a6;
    --gv-hairline:rgba(238,241,245,.08);
    --gv-accent:#2dd4bf;--gv-accent-ink:#04201c;--gv-accent-text:#5eead4;--gv-accent-soft:rgba(45,212,191,.16);
    --gv-comp:#e6866a;
    --gv-glass:rgba(19,22,28,.68);--gv-glass-strong:rgba(19,22,28,.88);
    --gv-chip:rgba(255,255,255,.06);--gv-chip-hover:rgba(255,255,255,.12);
    --gv-rim:rgba(255,255,255,.12);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(255,255,255,.03);
    --gv-shadow:0 12px 32px rgba(0,0,0,.44),0 2px 6px rgba(0,0,0,.28);
    --gv-card-shadow:0 2px 8px rgba(0,0,0,.22);
    --gv-viewer-bg:rgba(9,11,15,.88);
    --gv-ease:cubic-bezier(0.22,1,0.36,1);
    font:400 13px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    -webkit-font-smoothing:antialiased;color:var(--gv-text);
  }
  .gv-vars.gv-light{
    --gv-bg:#f5f6f8;--gv-surface:#ffffff;--gv-surface-raised:#eceff3;
    --gv-text:#111622;--gv-text-2:#475162;--gv-muted:#606b7e;
    --gv-hairline:rgba(17,22,34,.08);
    --gv-accent:#0f766e;--gv-accent-ink:#ffffff;--gv-accent-text:#0f766e;--gv-accent-soft:rgba(15,118,110,.11);
    --gv-comp:#c85c42;
    --gv-glass:rgba(255,255,255,.72);--gv-glass-strong:rgba(255,255,255,.90);
    --gv-chip:rgba(17,22,34,.05);--gv-chip-hover:rgba(17,22,34,.10);
    --gv-rim:rgba(17,22,34,.10);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 0 rgba(17,22,34,.04);
    --gv-shadow:0 8px 24px rgba(17,22,34,.07),0 1px 3px rgba(17,22,34,.05);
    --gv-card-shadow:0 1px 3px rgba(17,22,34,.05),0 6px 18px rgba(17,22,34,.04);
    --gv-viewer-bg:rgba(244,246,249,.88);
  }
  .gv-vars *,.gv-vars *::before,.gv-vars *::after{box-sizing:border-box}
  body.gv-page-active,body.gv-post-detail{padding-top:76px !important}
  body.gv-page-stories{padding-top:0 !important}
  body.gv-post-detail{background:#f5f6f8 !important}
  body.gv-post-detail.gv-dark-bg{background:#0c0e12 !important}
  body.gv-post-detail main{margin-left:auto !important;margin-right:auto !important}
  .gv-ig-hide{display:none !important}

  .gv-shell{position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:12px 16px 8px;pointer-events:none}
  .gv-bar{
    pointer-events:auto;display:flex;align-items:center;justify-content:space-between;gap:12px;
    max-width:1600px;margin:0 auto;min-height:52px;padding:6px 8px;overflow-x:auto;scrollbar-width:none;
    border-radius:16px;background:var(--gv-glass);
    backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);box-shadow:var(--gv-shadow),var(--gv-specular);
  }
  .gv-bar::-webkit-scrollbar{display:none}
  .gv-shell.gv-page-mode .gv-grid-only{display:none}
  .gv-shell.gv-story-mode .gv-bar{max-width:fit-content;margin:0 auto 0 16px;background:rgba(19,22,28,.78)}
  .gv-group{display:flex;align-items:center;gap:4px;flex:none}
  .gv-capsule{display:flex;align-items:center;gap:2px;flex:none;padding:4px;border-radius:12px;background:var(--gv-chip);border:1px solid var(--gv-hairline)}
  .gv-brand{display:flex;align-items:center;gap:8px;flex:none;padding:0 8px 0 4px;margin-right:4px}
  .gv-mark{display:block;flex:none;color:var(--gv-text)}
  .gv-title{font-size:15px;font-weight:600;letter-spacing:-0.01em;color:var(--gv-text);white-space:nowrap;line-height:1}
  .gv-count{font-size:12px;font-weight:500;color:var(--gv-muted);font-variant-numeric:tabular-nums;white-space:nowrap;padding:2px 8px;border-radius:8px;background:var(--gv-chip);border:1px solid var(--gv-hairline)}
  .gv-divider{width:1px;height:20px;flex:none;background:var(--gv-hairline);margin:0 4px}

  .gv-vars button{
    display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;
    font:500 13px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    color:var(--gv-text-2);border:1px solid transparent;border-radius:8px;
    min-width:32px;height:32px;padding:0 8px;background:transparent;cursor:pointer;
    transition:background-color 140ms var(--gv-ease),border-color 140ms var(--gv-ease),color 140ms var(--gv-ease),transform 120ms var(--gv-ease);
  }
  .gv-vars button:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars button:active{transform:scale(0.96)}
  .gv-vars button:focus-visible{outline:2px solid var(--gv-accent);outline-offset:2px}
  .gv-vars button svg{display:block;flex:none}
  .gv-vars .gv-icon-btn{width:32px;padding:0}
  .gv-vars .gv-btn-soft{background:var(--gv-chip);border-color:var(--gv-hairline);color:var(--gv-text-2)}
  .gv-vars .gv-btn-soft:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars .gv-btn-create{color:var(--gv-accent-text)}
  .gv-vars .gv-btn-create:hover{background:var(--gv-accent-soft);color:var(--gv-accent-text)}
  .gv-vars .gv-btn-paused{background:color-mix(in srgb,var(--gv-comp) 18%,transparent);border-color:color-mix(in srgb,var(--gv-comp) 42%,transparent);color:var(--gv-comp)}
  .gv-vars .gv-btn-paused:hover{background:color-mix(in srgb,var(--gv-comp) 26%,transparent);color:var(--gv-comp)}
  .gv-bar .gv-nav-active{background:var(--gv-accent-soft);color:var(--gv-accent-text);border-color:color-mix(in srgb,var(--gv-accent) 30%,transparent)}
  .gv-bar .gv-seg{height:28px;padding:0 12px;border-radius:8px;font-size:12px;font-weight:500;color:var(--gv-muted);white-space:nowrap}
  .gv-bar .gv-seg:hover{color:var(--gv-text);background:var(--gv-chip-hover)}
  .gv-bar .gv-on{background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}
  .gv-bar .gv-on:hover{background:var(--gv-accent);color:var(--gv-accent-ink);opacity:.92}

  .gv-layer{position:fixed;inset:0;z-index:2147483645;overflow:auto;padding-top:76px;background:var(--gv-bg);color:var(--gv-text);contain:layout style}
  .gv-context-wrap{max-width:1600px;margin:0 auto;padding:4px 16px 8px}
  .gv-context-wrap:empty{display:none}
  .gv-context{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:10px 14px;border-radius:14px;background:var(--gv-surface);border:1px solid var(--gv-hairline)}
  .gv-search-form{display:flex;align-items:center;gap:8px;flex:1;min-width:220px;max-width:460px}
  .gv-search-box{display:flex;align-items:center;gap:8px;flex:1;height:34px;padding:0 12px;border-radius:10px;background:var(--gv-chip);border:1px solid var(--gv-hairline);color:var(--gv-muted)}
  .gv-search-box:focus-within{border-color:var(--gv-accent);color:var(--gv-text)}
  .gv-search-input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:400 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;color:var(--gv-text)}
  .gv-search-input::placeholder{color:var(--gv-muted)}
  .gv-profile-head{display:flex;align-items:center;gap:12px;min-width:0}
  .gv-profile-avatar{width:36px;height:36px;border-radius:50%;object-fit:cover;flex:none;border:1px solid var(--gv-hairline)}
  .gv-profile-name{font-size:15px;font-weight:600;color:var(--gv-text);white-space:nowrap}
  .gv-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
  .gv-tabs .gv-tab{height:28px;padding:0 12px;font-size:12px;border-radius:8px;color:var(--gv-muted)}
  .gv-tabs .gv-tab-active{background:var(--gv-accent-soft);color:var(--gv-accent-text)}

  .gv-search-pop{
    position:fixed;top:74px;left:50%;transform:translateX(-50%);z-index:2147483647;
    width:min(420px,calc(100vw - 32px));padding:12px;border-radius:16px;
    background:var(--gv-glass-strong);backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);box-shadow:var(--gv-shadow),var(--gv-specular);
    display:flex;flex-direction:column;gap:10px;animation:gv-fade 150ms var(--gv-ease);
  }
  .gv-search-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:3px;border-radius:10px;background:var(--gv-chip);border:1px solid var(--gv-hairline)}
  .gv-vars .gv-stab{height:28px;padding:0 6px;font-size:12px;border-radius:7px;color:var(--gv-muted)}
  .gv-vars .gv-stab-on{background:var(--gv-accent);color:var(--gv-accent-ink)}
  .gv-search-hint{font-size:12px;color:var(--gv-muted);padding:0 2px;display:flex;align-items:center;justify-content:space-between;gap:8px}

  .gv-vars .gv-acct-btn{width:28px;min-width:28px;padding:0;margin-left:-2px}
  .gv-acct-pop{
    position:fixed;top:70px;left:50%;z-index:2147483647;
    width:276px;max-width:calc(100vw - 24px);padding:8px;border-radius:16px;
    background:var(--gv-glass-strong);backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);box-shadow:var(--gv-shadow),var(--gv-specular);
    display:flex;flex-direction:column;gap:4px;animation:gv-fade 150ms var(--gv-ease);
  }
  .gv-acct-head{font-size:11px;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;color:var(--gv-muted);padding:6px 10px 4px}
  .gv-vars .gv-acct-row{
    width:100%;height:auto;min-height:46px;padding:8px 10px;border-radius:10px;
    display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;
    color:var(--gv-text);border:1px solid transparent;background:transparent;
  }
  .gv-vars .gv-acct-row:hover{background:var(--gv-chip-hover)}
  .gv-vars .gv-acct-row-on{background:var(--gv-accent-soft);border-color:color-mix(in srgb,var(--gv-accent) 28%,transparent)}
  .gv-acct-left{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
  .gv-acct-avatar{
    width:30px;height:30px;border-radius:50%;flex:none;
    display:flex;align-items:center;justify-content:center;
    font-size:12px;font-weight:600;color:var(--gv-text-2);
    background:var(--gv-chip);border:1px solid var(--gv-hairline);
  }
  .gv-acct-row-on .gv-acct-avatar{background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent}
  .gv-acct-meta{display:flex;flex-direction:column;min-width:0;gap:1px}
  .gv-acct-name{font-size:13px;font-weight:600;color:var(--gv-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gv-acct-sub{font-size:11.5px;color:var(--gv-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gv-acct-right{display:flex;align-items:center;gap:6px;flex:none;color:var(--gv-muted);font-size:11px;font-variant-numeric:tabular-nums}
  .gv-acct-check{color:var(--gv-accent-text);display:flex;align-items:center}
  .gv-acct-sep{height:1px;background:var(--gv-hairline);margin:4px 6px}
  .gv-vars .gv-acct-add{
    width:100%;height:36px;padding:0 10px;border-radius:10px;justify-content:flex-start;gap:8px;
    color:var(--gv-accent-text);font-weight:500;
  }
  .gv-vars .gv-acct-add:hover{background:var(--gv-accent-soft);color:var(--gv-accent-text)}
  .gv-vars .gv-acct-add:disabled{opacity:.45;cursor:default}

  .gv-stories-wrap{max-width:1600px;margin:0 auto;padding:4px 16px 12px}
  .gv-stories-wrap:has(.gv-stories:empty){display:none}
  .gv-stories{display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;padding:12px 16px;border-radius:16px;background:var(--gv-surface);border:1px solid var(--gv-hairline)}
  .gv-stories::-webkit-scrollbar{display:none}
  .gv-stories:empty{display:none}
  .gv-vars .gv-story{display:flex;flex:none;flex-direction:column;align-items:center;gap:6px;width:84px;height:auto;padding:4px 2px;background:none;border:0;border-radius:12px}
  .gv-vars .gv-story:hover{background:var(--gv-chip)}
  .gv-story-ring{width:60px;height:60px;border-radius:50%;padding:2px;background:linear-gradient(135deg,var(--gv-accent),var(--gv-comp));display:flex;align-items:center;justify-content:center}
  .gv-story-ring img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;border:2px solid var(--gv-surface)}
  .gv-story > span:last-child{max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:400;color:var(--gv-text-2);line-height:1.25}

  .gv-main{max-width:1600px;margin:0 auto;padding:4px 16px 32px;min-height:0}
  .gv-main.gv-main-square{padding:0 16px 32px}
  .gv-grid{display:grid;gap:16px;align-items:stretch}
  .gv-square{gap:4px}
  .gv-tile{
    position:relative;overflow:hidden;border-radius:14px;display:flex;flex-direction:column;
    background:var(--gv-surface);border:1px solid var(--gv-hairline);
    box-shadow:var(--gv-card-shadow);cursor:zoom-in;contain:content;
    transition:border-color 160ms var(--gv-ease),opacity 200ms var(--gv-ease);
  }
  .gv-tile:hover{border-color:color-mix(in srgb,var(--gv-accent) 36%,var(--gv-hairline))}
  .gv-square .gv-tile{border-radius:6px;border:0;box-shadow:none}
  .gv-media{position:relative;aspect-ratio:1;overflow:hidden;background:var(--gv-surface-raised)}
  .gv-vertical .gv-media{aspect-ratio:4/5}
  .gv-media img,.gv-media video{width:100%;height:100%;object-fit:cover;display:block;transition:transform 260ms var(--gv-ease)}
  .gv-media:hover img{transform:scale(1.02)}
  .gv-badges{position:absolute;top:8px;right:8px;display:flex;gap:4px;pointer-events:none}
  .gv-badge{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:rgba(12,14,18,.58);color:#f1f5f9;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.16)}
  .gv-vars .gv-dl-btn{position:absolute;right:8px;bottom:8px;width:32px;height:32px;padding:0;border-radius:10px;background:rgba(12,14,18,.68);color:#f1f5f9;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.20);opacity:0;transform:translateY(2px);transition:opacity 160ms var(--gv-ease),transform 160ms var(--gv-ease),background-color 140ms var(--gv-ease)}
  .gv-vars .gv-media:hover .gv-dl-btn,.gv-vars .gv-dl-btn:focus-visible{opacity:1;transform:translateY(0)}
  .gv-vars .gv-dl-btn:hover{background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent}

  .gv-info{flex:1;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-wrap:anywhere}
  .gv-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:20px}
  .gv-author{font-size:13px;font-weight:600;color:var(--gv-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gv-time{font-size:12px;font-weight:400;color:var(--gv-muted);font-variant-numeric:tabular-nums;white-space:nowrap;flex:none}
  .gv-caption{margin:0;font-size:13px;line-height:1.5;color:var(--gv-text-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
  .gv-square .gv-info,.gv-brief .gv-caption{display:none}
  .gv-brief .gv-info{padding:10px 12px;gap:6px}

  .gv-actions-row{display:flex;align-items:center;justify-content:space-between;gap:4px;padding-top:8px;border-top:1px solid var(--gv-hairline)}
  .gv-actions-left,.gv-actions-right{display:flex;align-items:center;gap:2px}
  .gv-vars .gv-act{height:28px;min-width:28px;padding:0 6px;border-radius:8px;gap:4px;font-size:12px;font-weight:500;color:var(--gv-muted);font-variant-numeric:tabular-nums}
  .gv-vars .gv-act:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars .gv-act-liked{color:var(--gv-comp)}
  .gv-vars .gv-act-liked svg{fill:var(--gv-comp);stroke:var(--gv-comp)}
  .gv-vars .gv-act-liked:hover{color:var(--gv-comp);background:color-mix(in srgb,var(--gv-comp) 14%,transparent)}
  .gv-vars .gv-act-saved{color:var(--gv-accent-text)}
  .gv-vars .gv-act-saved svg{fill:var(--gv-accent);stroke:var(--gv-accent)}
  .gv-vars .gv-act-saved:hover{color:var(--gv-accent-text);background:var(--gv-accent-soft)}
  .gv-brief .gv-actions-row{padding-top:6px}

  .gv-horizontal{gap:20px}
  .gv-horizontal .gv-tile{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);max-width:820px;width:100%;margin:0 auto;align-items:stretch}
  .gv-horizontal .gv-media{width:100%;height:100%;aspect-ratio:4/3}
  .gv-horizontal .gv-info{padding:20px 24px;justify-content:space-between;gap:16px;border-left:1px solid var(--gv-hairline)}
  .gv-horizontal .gv-info-top{display:flex;flex-direction:column;gap:12px}
  .gv-horizontal .gv-author{font-size:14px}
  .gv-horizontal .gv-caption{-webkit-line-clamp:12;line-height:1.6}
  .gv-horizontal .gv-actions-row{padding-top:12px}
  .gv-empty-meta{font-size:12px;color:var(--gv-muted)}

  .gv-vars .gv-more{display:flex;margin:20px auto 8px;height:36px;padding:0 20px;border-radius:12px;background:var(--gv-glass);color:var(--gv-text-2);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);border:1px solid var(--gv-rim);box-shadow:var(--gv-specular)}
  .gv-vars .gv-more:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-empty-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:64px 24px;text-align:center;color:var(--gv-muted)}
  .gv-empty-state strong{font-size:14px;font-weight:500;color:var(--gv-text-2)}

  .gv-viewer{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:28px;background:var(--gv-viewer-bg);backdrop-filter:blur(28px) saturate(150%);-webkit-backdrop-filter:blur(28px) saturate(150%);color:var(--gv-text);animation:gv-fade 160ms var(--gv-ease)}
  .gv-modal-post{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(300px,380px);width:min(1080px,100%);height:min(760px,calc(100vh - 56px));overflow:hidden;border-radius:20px;background:var(--gv-surface);border:1px solid var(--gv-rim);box-shadow:var(--gv-shadow),var(--gv-specular)}
  .gv-modal-media{position:relative;min-width:0;min-height:0;background:#07080b;display:flex;align-items:center;justify-content:center}
  .gv-modal-media img,.gv-modal-media video{width:100%;height:100%;object-fit:contain;display:block}
  .gv-nav-arrow{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:36px;padding:0;border-radius:50%;background:rgba(19,22,28,.64);color:#f1f5f9;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.16)}
  .gv-nav-arrow:hover{background:rgba(19,22,28,.86);color:#fff}
  .gv-nav-prev{left:12px}.gv-nav-next{right:12px}
  .gv-modal-side{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--gv-hairline);background:var(--gv-surface)}
  .gv-modal-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--gv-hairline)}
  .gv-modal-author{display:flex;align-items:center;gap:8px;min-width:0}
  .gv-modal-body{flex:1;min-height:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:12px}
  .gv-modal-caption{margin:0;font-size:13.5px;line-height:1.6;color:var(--gv-text-2);white-space:pre-wrap;overflow-wrap:anywhere}
  .gv-modal-comments{display:flex;flex-direction:column;gap:10px;padding-top:12px;border-top:1px solid var(--gv-hairline)}
  .gv-modal-comment{font-size:13px;line-height:1.45;color:var(--gv-text-2);overflow-wrap:anywhere}
  .gv-modal-comment b{color:var(--gv-text);font-weight:600;margin-right:6px}
  .gv-modal-comment .gv-time{margin-left:6px;font-size:11px}
  .gv-modal-foot{display:flex;flex-direction:column;gap:10px;padding:12px 16px 14px;border-top:1px solid var(--gv-hairline);background:var(--gv-surface)}
  .gv-modal-actions-bar{display:flex;align-items:center;justify-content:space-between;gap:4px}
  .gv-comment-form{display:flex;align-items:center;gap:8px}
  .gv-comment-input{flex:1;min-width:0;height:36px;padding:0 12px;border-radius:10px;background:var(--gv-chip);border:1px solid var(--gv-hairline);outline:0;font:400 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;color:var(--gv-text)}
  .gv-comment-input:focus{border-color:var(--gv-accent)}
  .gv-comment-input::placeholder{color:var(--gv-muted)}
  .gv-vars .gv-comment-send{height:36px;padding:0 14px;border-radius:10px;background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent}
  .gv-vars .gv-comment-send:hover{background:var(--gv-accent);color:var(--gv-accent-ink);opacity:.92}
  .gv-modal-sublink{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--gv-muted)}
  .gv-vars .gv-link-btn{height:26px;padding:0 8px;border-radius:6px;font-size:12px;color:var(--gv-accent-text)}
  .gv-vars .gv-link-btn:hover{background:var(--gv-accent-soft);color:var(--gv-accent-text)}

  .gv-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;background:rgba(19,22,28,.90);color:#eef1f5;backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 32px rgba(0,0,0,.38);font:500 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;animation:gv-rise 180ms cubic-bezier(0.22,1,0.36,1)}
  .gv-modal{position:fixed;top:84px;left:50%;transform:translateX(-50%);z-index:2147483647;min-width:320px;max-width:90vw;padding:18px;border-radius:16px;background:rgba(19,22,28,.92);color:#eef1f5;backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 44px rgba(0,0,0,.46);font:400 13px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif}
  .gv-modal pre{margin:0 0 14px;padding:12px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font:400 12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;user-select:text;white-space:pre-wrap}
  .gv-modal-actions{display:flex;gap:8px;justify-content:flex-end}
  .gv-modal button{height:32px;padding:0 14px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);color:#eef1f5;font:500 13px/1 -apple-system,sans-serif;cursor:pointer}
  .gv-modal button.gv-modal-primary{background:#2dd4bf;color:#04201c;border-color:transparent}

  @keyframes gv-fade{from{opacity:0}to{opacity:1}}
  @keyframes gv-rise{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}
  @media (max-width:780px){
    .gv-horizontal .gv-tile{grid-template-columns:1fr}
    .gv-horizontal .gv-info{border-left:0;border-top:1px solid var(--gv-hairline)}
    .gv-count{display:none}
    .gv-modal-post{grid-template-columns:1fr;grid-template-rows:minmax(220px,46%) 1fr;height:calc(100vh - 32px)}
    .gv-modal-side{border-left:0;border-top:1px solid var(--gv-hairline)}
  }
  @media (prefers-reduced-transparency:reduce){
    .gv-bar,.gv-viewer,.gv-search-pop,.gv-vars .gv-more,.gv-toast,.gv-modal{backdrop-filter:none;-webkit-backdrop-filter:none;background:var(--gv-surface)}
    .gv-viewer{background:var(--gv-bg)}
    .gv-toast,.gv-modal{background:#13161c}
  }
  @media (prefers-reduced-motion:reduce){
    .gv-vars *,.gv-toast,.gv-viewer{transition:none !important;animation:none !important}
  }`;

  const addStyles = () => {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch {
      const s = document.createElement('style');
      s.textContent = CSS;
      document.head.appendChild(s);
    }
  };

  const brandMark = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('gv-mark');
    for (const [x, y, fill, op] of [[2, 2, 'currentColor', '0.88'], [11, 2, 'var(--gv-accent)', '1'], [2, 11, 'currentColor', '0.45'], [11, 11, 'currentColor', '0.72']]) {
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', '7');
      r.setAttribute('height', '7');
      r.setAttribute('rx', '2');
      r.setAttribute('fill', fill);
      r.setAttribute('fill-opacity', op);
      svg.appendChild(r);
    }
    return svg;
  };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null && text !== '') n.textContent = text;
    return n;
  };

  const toast = (msg) => {
    const box = el('div', 'gv-toast', msg);
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2600);
  };

  const insideOurs = (n) => !!(n && (shell?.contains(n) || gridLayer?.contains(n) || viewer?.contains(n) || searchPop?.contains(n) || acctPop?.contains(n)));

  const sourceOf = (m) => {
    if (!m) return null;
    const u = m.currentSrc || m.src || '';
    return u.startsWith('https://') ? u : null;
  };

  // Zero-array canonical filename scan (benchmarked 1.66x faster than split().pop() in V8)
  const canonicalMediaKey = (url) => {
    let end = url.indexOf('?');
    if (end === -1) end = url.length;
    const slash = url.lastIndexOf('/', end - 1);
    return slash >= 0 && end - slash - 1 > 10 ? url.slice(slash + 1, end) : url.slice(0, end);
  };

  const shortcodeFrom = (href) => {
    if (!href) return null;
    const m = RE_SHORTCODE.exec(href);
    return m ? m[1] : null;
  };

  const userFrom = (node) => {
    const raw = node?.getAttribute?.('href');
    if (!raw) return null;
    const q = raw.indexOf('?');
    const path = q === -1 ? raw : raw.slice(0, q);
    const m = RE_USER_PATH.exec(path);
    return m ? m[1] : null;
  };

  const button = ({ iconName, label, title, cls = '', onclick }) => {
    const node = el('button', cls);
    node.type = 'button';
    if (title) { node.title = title; node.setAttribute('aria-label', title); }
    if (iconName) node.appendChild(icon(iconName, 16));
    if (label) node.appendChild(el('span', '', label));
    node.onclick = (e) => { e.stopPropagation(); onclick(); };
    return node;
  };

  // Serialize custom-scheme navigations so back-to-back calls do not cancel each other in WKWebView.
  const flushScheme = () => {
    schemeTimer = 0;
    if (!schemeQueue.length) return;
    const next = schemeQueue.shift();
    try { location.href = next; } catch {}
    if (schemeQueue.length) schemeTimer = setTimeout(flushScheme, 45);
  };
  const sendScheme = (url) => {
    if (!url) return;
    schemeQueue.push(url);
    if (!schemeTimer) flushScheme();
  };

  const download = (url) => {
    if (!url) return toast('Không tải được file này');
    sendScheme('gridview-dl://save?url=' + encodeURIComponent(url));
  };

  const isAuthPage = () => {
    const p = location.pathname;
    if (p.startsWith('/accounts/login') || p.startsWith('/challenge') || p.startsWith('/consent')) return true;
    return !!document.querySelector('input[name="password"]');
  };

  const profilePathMatch = (p = location.pathname) => {
    let s = 0, e = p.length;
    if (p.charCodeAt(0) === 47) s = 1;
    if (e > s && p.charCodeAt(e - 1) === 47) e -= 1;
    if (e <= s) return null;
    const segs = p.slice(s, e).split('/');
    if (!segs.length || RESERVED.has(segs[0].toLowerCase()) || /\.(?:html?|php|json)$/i.test(segs[0])) return null;
    if (segs.length === 1) return { user: segs[0], tab: 'posts' };
    if (segs.length === 2 && (segs[1] === 'saved' || segs[1] === 'reels' || segs[1] === 'tagged')) {
      return { user: segs[0], tab: segs[1] };
    }
    return null;
  };

  const routeKind = (p = location.pathname) => {
    if (p.startsWith('/stories')) return 'story';
    if (p.startsWith('/direct') || p.startsWith('/notifications') || p.startsWith('/accounts') || p.startsWith('/reels')) return 'page';
    if (RE_POST_DETAIL.test(p)) return 'page';
    if (p === '/explore/locations/' || p === '/explore/locations') return 'page';
    if (p === '/' || p.startsWith('/explore') || profilePathMatch(p)) return 'grid';
    return 'page';
  };

  const gridOffForRoute = () => { try { return sessionStorage.getItem('gridview-off') === '1'; } catch { return false; } };
  const rememberGrid = (on) => { try { sessionStorage.setItem('gridview-off', on ? '' : '1'); } catch {} };
  const cacheKey = () => 'gridview-cache:' + location.pathname;

  // --- Snapshot persistence & Pause ---
  const saveSnapshot = () => {
    if (shellMode !== 'grid' || !gridLayer || !items.length) return;
    try {
      savedScrollTop = gridLayer.scrollTop;
      const cap = Math.min(items.length, MAX_CACHE_ITEMS);
      const out = new Array(cap);
      for (let i = 0; i < cap; i++) {
        const it = items[i];
        out[i] = {
          url: it.url, link: it.link, code: it.code, info: it.info,
          isVideo: it.isVideo, videoUrl: it.videoUrl, isCarousel: it.isCarousel,
          liked: it.liked, saved: it.saved, hasRepost: it.hasRepost,
          likes: it.likes, comments: it.comments, reposts: it.reposts, shares: it.shares,
          feedScrollY: typeof it.feedScrollY === 'number' ? it.feedScrollY : undefined,
          localComments: Array.isArray(it.localComments) ? it.localComments.slice(-10) : undefined,
        };
      }
      sessionStorage.setItem(cacheKey(), JSON.stringify({
        scrollTop: savedScrollTop,
        stories: [...stories.entries()].slice(0, 30),
        items: out,
      }));
    } catch {}
  };

  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveSnapshot, 260);
  };

  const appendStoryNode = (name, url) => {
    if (!tray || stories.has(name) || !url) return;
    stories.set(name, url);
    const node = el('button', 'gv-story');
    node.type = 'button';
    node.title = `Story của ${name}`;
    node.setAttribute('aria-label', `Story của ${name}`);
    node.onclick = () => go(`/stories/${encodeURIComponent(name)}/`);
    const ring = el('span', 'gv-story-ring');
    const img = document.createElement('img');
    img.src = url; img.alt = name; img.loading = 'lazy'; img.decoding = 'async';
    ring.appendChild(img);
    node.append(ring, el('span', '', name));
    tray.appendChild(node);
  };

  const restoreSnapshot = () => {
    try {
      const raw = sessionStorage.getItem(cacheKey());
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.items) || !data.items.length) return false;
      if (location.pathname === '/' && Array.isArray(data.stories)) {
        for (const [n, u] of data.stories) appendStoryNode(n, u);
      }
      for (const entry of data.items) {
        if (!entry?.url) continue;
        const k = canonicalMediaKey(entry.url);
        if (seen.has(k) || (entry.code && seenPosts.has(entry.code))) continue;
        seen.add(k);
        if (entry.code) seenPosts.add(entry.code);
        addTile({ ...entry, article: null });
      }
      if (gridLayer && data.scrollTop > 0) {
        requestAnimationFrame(() => { if (gridLayer) gridLayer.scrollTop = data.scrollTop; });
      }
      return items.length > 0;
    } catch { return false; }
  };

  // --- Action matching (EN + VI + SVG <title> + positional <section> fallback) ---
  const labelOfControl = (elNode) => {
    if (!elNode) return '';
    const svg = elNode.tagName === 'svg' ? elNode : elNode.querySelector('svg');
    const a1 = elNode.getAttribute?.('aria-label') || '';
    const a2 = svg?.getAttribute?.('aria-label') || '';
    const t = svg?.querySelector('title')?.textContent || '';
    return `${a1} ${a2} ${t}`.trim();
  };

  const isMainActionButton = (node) => {
    if (!node || node.closest('header') || node.closest('form') || node.closest('ul')) return false;
    const svg = node.querySelector('svg');
    if (!svg) return false;
    const r = svg.getBoundingClientRect?.();
    const w = (r && r.width > 0) ? r.width : parseFloat(svg.getAttribute('width') || '24');
    return !(w > 0 && w < 18);
  };

  const actionRowControls = (article) => {
    if (!article) return [];
    const sections = article.getElementsByTagName('section');
    for (let i = 0; i < sections.length; i++) {
      const btns = [...sections[i].querySelectorAll('button,[role="button"],a[role="button"]')].filter(isMainActionButton);
      if (btns.length >= 3 && btns.length <= 12) return btns;
    }
    const allBtns = [...article.querySelectorAll('button,[role="button"]')].filter(isMainActionButton);
    const known = allBtns.find((b) => {
      const l = labelOfControl(b);
      return ACTION_PATTERNS.share.test(l) || ACTION_PATTERNS.repost.test(l);
    });
    if (known) {
      let row = known.parentElement;
      for (let i = 0; i < 6 && row && row !== article; i++) {
        const g = [...row.querySelectorAll('button,[role="button"]')].filter(isMainActionButton);
        if (g.length >= 3 && g.length <= 12) return g;
        row = row.parentElement;
      }
    }
    return [];
  };

  const findActionBtn = (article, kind) => {
    if (!article) return null;
    const controls = actionRowControls(article);
    const pat = ACTION_PATTERNS[kind];
    for (let i = 0; i < controls.length; i++) {
      if (pat.test(labelOfControl(controls[i]))) return controls[i];
    }
    const allBtns = article.querySelectorAll('button,[role="button"],a[role="button"]');
    for (let i = 0; i < allBtns.length; i++) {
      const b = allBtns[i];
      if (isMainActionButton(b) && pat.test(labelOfControl(b))) return b;
    }
    // Deep SVG label scan catches wrappers where outer div does not carry aria-label
    const svgs = article.querySelectorAll('svg');
    for (let i = 0; i < svgs.length; i++) {
      const svg = svgs[i];
      if (svg.closest('header') || svg.closest('form') || svg.closest('ul')) continue;
      const r = svg.getBoundingClientRect?.();
      const w = (r && r.width > 0) ? r.width : parseFloat(svg.getAttribute('width') || '24');
      if (w > 0 && w < 18) continue;
      const label = `${svg.getAttribute('aria-label') || ''} ${svg.querySelector('title')?.textContent || ''}`.trim();
      if (label && pat.test(label)) {
        const ctrl = svg.closest('button,[role="button"],a[role="button"]');
        if (ctrl && !ctrl.closest('header') && !ctrl.closest('form') && !ctrl.closest('ul')) return ctrl;
      }
    }
    if (controls.length >= 3) {
      if (kind === 'like') return controls[0];
      if (kind === 'comment') return controls[1];
      if (kind === 'save') return controls[controls.length - 1];
    }
    return null;
  };

  const hasIcon = (node) => !!(node && (node.tagName === 'svg' || node.querySelector?.('svg')));

  const iconButtonCount = (container) => {
    if (!container) return 0;
    const btns = container.querySelectorAll('button,[role="button"],a[role="button"]');
    let n = 0;
    for (let i = 0; i < btns.length; i++) if (hasIcon(btns[i])) n += 1;
    return n;
  };

  const countFromBtn = (btn) => {
    if (!btn) return '';
    const pool = [btn.textContent];
    // Accept adjacent text/count siblings even when clickable (e.g. <span role="button">8.285</span>),
    // as long as the sibling does not contain an SVG icon (which would be the next action button).
    const next = btn.nextElementSibling;
    if (next && !hasIcon(next)) pool.push(next.textContent);
    let cur = btn.parentElement;
    for (let d = 0; d < 2 && cur; d++) {
      if (cur.tagName === 'SECTION' || cur.tagName === 'ARTICLE') break;
      if (iconButtonCount(cur) <= 1) {
        const kids = cur.children;
        for (let i = 0; i < Math.min(kids.length, 4); i++) {
          if (kids[i] !== btn && !hasIcon(kids[i])) pool.push(kids[i].textContent);
        }
        const cNext = cur.nextElementSibling;
        if (cNext && !hasIcon(cNext)) pool.push(cNext.textContent);
      }
      cur = cur.parentElement;
    }
    pool.push(labelOfControl(btn));
    for (let i = 0; i < pool.length; i++) {
      const raw = pool[i];
      if (!raw) continue;
      const clean = raw.trim();
      if (!clean || clean.length > 48) continue;
      let m = RE_EXACT_NUM.exec(clean);
      if (m) return m[1].trim();
      m = RE_EMBED_NUM.exec(clean);
      if (m) return m[1].trim();
      m = RE_LABEL_NUM.exec(clean);
      if (m) return m[1].trim();
    }
    return '';
  };

  const readLikesFromArticle = (article, likeBtn) => {
    const direct = countFromBtn(likeBtn);
    if (direct) return direct;
    const likedLink = article.querySelector('a[href*="/liked_by/"]');
    if (likedLink) {
      const m = RE_ANY_NUM.exec(likedLink.textContent || '');
      if (m) return m[0].trim();
    }
    const cands = article.querySelectorAll('a,button,[role="button"],span');
    for (let i = 0; i < cands.length; i++) {
      const node = cands[i];
      if (node.closest('header') || node.closest('form') || node.closest('ul')) continue;
      const t = (node.textContent || '').trim();
      if (!t || t.length > 36) continue;
      const m = RE_LIKES_LINE.exec(t);
      if (m) return m[1].trim();
    }
    return '';
  };

  const readPostState = (article) => {
    if (!article) return { liked: false, saved: false, hasRepost: false, likes: '', comments: '', reposts: '', shares: '' };
    const likeBtn = findActionBtn(article, 'like');
    const commentBtn = findActionBtn(article, 'comment');
    const shareBtn = findActionBtn(article, 'share');
    const saveBtn = findActionBtn(article, 'save');
    const allBtns = article.querySelectorAll('button,[role="button"]');
    let repostBtn = null;
    for (let i = 0; i < allBtns.length; i++) {
      if (isMainActionButton(allBtns[i]) && ACTION_PATTERNS.repost.test(labelOfControl(allBtns[i]))) {
        repostBtn = allBtns[i]; break;
      }
    }
    const liked = RE_UNLIKED_CHECK.test(labelOfControl(likeBtn))
      || !!likeBtn?.querySelector('svg[fill="#ff3040"],svg[fill="rgb(255, 48, 64)"]');
    const saved = RE_SAVED_CHECK.test(labelOfControl(saveBtn));
    const likes = readLikesFromArticle(article, likeBtn);
    const comments = countFromBtn(commentBtn)
      || (RE_ANY_NUM.exec(article.querySelector('a[href*="/comments/"]')?.textContent || '')?.[0] || '');
    return {
      liked, saved, hasRepost: !!repostBtn,
      likes: likes.trim(), comments: comments.trim(),
      reposts: countFromBtn(repostBtn).trim(), shares: countFromBtn(shareBtn).trim(),
    };
  };

  const readComments = (article, postAuthor, postCaption) => {
    if (!article) return [];
    const out = [];
    const dedup = new Set();
    const listItems = article.querySelectorAll('ul li');
    for (let i = 0; i < listItems.length && out.length < 12; i++) {
      const li = listItems[i];
      const links = li.querySelectorAll('a[href]');
      let author = '';
      for (let j = 0; j < links.length; j++) {
        const u = userFrom(links[j]);
        if (u && !RESERVED.has(u.toLowerCase())) { author = u; break; }
      }
      let best = '';
      const spans = li.querySelectorAll('span[dir="auto"],span');
      for (let j = 0; j < spans.length; j++) {
        const t = spans[j].textContent.trim();
        if (t.length > best.length && t !== author && !RE_TIME_ONLY.test(t) && !RE_COMMENT_NOISE.test(t)) best = t;
      }
      if (!best || best === postCaption || (postAuthor === author && postCaption && postCaption.startsWith(best.slice(0, 20)))) continue;
      const k = `${author}:${best}`;
      if (dedup.has(k)) continue;
      dedup.add(k);
      out.push({ author, text: best, time: li.querySelector('time')?.textContent?.trim() || '' });
    }
    return out;
  };

  const hasShortcodeBoundary = (href, code) => {
    const idx = href.indexOf('/' + code);
    if (idx === -1) return false;
    const next = href.charAt(idx + 1 + code.length);
    return next === '' || next === '/' || next === '?' || next === '#';
  };

  const findArticleFor = (item) => {
    if (item.article) {
      if (item.article.isConnected) return item.article;
      item.article = null; // Free detached DOM subtree for GC
    }
    if (!item.code) return null;
    const links = document.querySelectorAll(`a[href*="/${item.code}"]`);
    for (let i = 0; i < links.length; i++) {
      if (insideOurs(links[i])) continue;
      if (!hasShortcodeBoundary(links[i].getAttribute('href') || '', item.code)) continue;
      const art = links[i].closest('article');
      if (art) { item.article = art; return art; }
    }
    return null;
  };

  const dispatchRealClick = (node) => {
    const target = node?.closest?.('button,[role="button"],a[role="button"]') || node;
    if (!target) return;
    const opts = { bubbles: true, cancelable: true, view: window };
    try {
      if (typeof PointerEvent === 'function') {
        target.dispatchEvent(new PointerEvent('pointerdown', opts));
      }
      target.dispatchEvent(new MouseEvent('mousedown', opts));
      if (typeof PointerEvent === 'function') {
        target.dispatchEvent(new PointerEvent('pointerup', opts));
      }
      target.dispatchEvent(new MouseEvent('mouseup', opts));
    } catch {}
    target.click();
  };

  // Remount virtualized Instagram <article> silently by seeking the hidden underlying feed.
  const ensureArticle = (item, cb) => {
    const live = findArticleFor(item);
    if (live) { cb(live, null, ''); return; }
    if (typeof item.feedScrollY !== 'number' || seekingArticle) {
      cb(null, null, typeof item.feedScrollY !== 'number' ? 'no-article' : 'busy');
      return;
    }
    const scroller = document.scrollingElement || document.documentElement;
    const prevY = scroller.scrollTop;
    seekingArticle = true;
    const restore = () => {
      try {
        window.scrollTo(0, prevY);
        window.dispatchEvent(new Event('scroll'));
      } catch {}
      seekingArticle = false;
    };
    window.scrollTo(0, Math.max(0, item.feedScrollY));
    window.dispatchEvent(new Event('scroll'));
    let tries = 0;
    const attempt = () => {
      tries += 1;
      const found = findArticleFor(item);
      if (found) { cb(found, restore, ''); return; }
      if (tries >= 4) { restore(); cb(null, null, 'unmounted'); return; }
      setTimeout(attempt, 130);
    };
    setTimeout(attempt, 130);
  };

  const bumpCount = (raw, delta) => {
    if (!raw) return raw;
    const trimmed = String(raw).trim();
    if (RE_INT.test(trimmed)) return String(Math.max(0, parseInt(trimmed, 10) + delta));
    const gm = RE_GROUPED_INT.exec(trimmed);
    if (gm) {
      const sep = gm[1];
      const n = Math.max(0, parseInt(trimmed.split(sep).join(''), 10) + delta);
      return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
    }
    return raw;
  };

  const setBtnLabel = (btn, text) => {
    if (!btn) return;
    let s = btn.querySelector('span');
    if (!text) { if (s) s.textContent = ''; return; }
    if (!s) { s = el('span', '', text); btn.appendChild(s); }
    else s.textContent = text;
  };

  const syncTileState = (item) => {
    if (item.tileLikeBtn) {
      item.tileLikeBtn.classList.toggle('gv-act-liked', !!item.liked);
      const lt = item.liked ? 'Bỏ thích' : 'Thích bài viết';
      item.tileLikeBtn.title = lt; item.tileLikeBtn.setAttribute('aria-label', lt);
      setBtnLabel(item.tileLikeBtn, item.likes || '');
    }
    if (item.tileCommentBtn) setBtnLabel(item.tileCommentBtn, item.comments || '');
    if (item.tileShareBtn) setBtnLabel(item.tileShareBtn, item.shares || '');
    if (item.hasRepost && item.tileLeftActs && !item.tileRepostBtn) {
      const repostBtn = button({ iconName: 'repost', label: item.reposts || '', cls: 'gv-act', title: 'Đăng lại', onclick: () => triggerPostAction(item, 'repost', repostBtn) });
      item.tileRepostBtn = repostBtn;
      item.tileLeftActs.appendChild(repostBtn);
    } else if (item.tileRepostBtn) {
      setBtnLabel(item.tileRepostBtn, item.reposts || '');
    }
    if (item.tileSaveBtn) {
      item.tileSaveBtn.classList.toggle('gv-act-saved', !!item.saved);
      const st = item.saved ? 'Bỏ lưu' : 'Lưu bài viết';
      item.tileSaveBtn.title = st; item.tileSaveBtn.setAttribute('aria-label', st);
    }
  };

  const copyPostLink = (link) => {
    if (!link) return toast('Không tìm thấy liên kết bài viết');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(
        () => toast('Đã sao chép liên kết bài viết'),
        () => toast('Không sao chép được liên kết'),
      );
    } else toast('Đã lấy liên kết bài viết');
  };

  const submitInlineComment = (item, text, onDone) => {
    ensureArticle(item, (art, restore, reason) => {
      const ta = art?.querySelector('textarea');
      if (!ta) { restore?.(); onDone?.(false, reason || 'missing'); return; }
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(ta, text); else ta.value = text;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      const form = ta.closest('form');
      if (!form) { restore?.(); onDone?.(false, 'missing'); return; }
      setTimeout(() => {
        const btns = form.querySelectorAll('button,[role="button"]');
        let postBtn = null;
        for (let i = 0; i < btns.length; i++) {
          if (RE_POST_BTN.test(btns[i].textContent.trim())) { postBtn = btns[i]; break; }
        }
        if (postBtn) {
          if (postBtn.disabled || postBtn.getAttribute('aria-disabled') === 'true') {
            restore?.();
            onDone?.(false, 'disabled');
            return;
          }
          dispatchRealClick(postBtn);
          if (restore) setTimeout(restore, 160);
          onDone?.(true);
          return;
        }
        if (form.requestSubmit) {
          form.requestSubmit();
          if (restore) setTimeout(restore, 160);
          onDone?.(true);
          return;
        }
        restore?.();
        onDone?.(false, 'missing');
      }, 80);
    });
    return true;
  };

  const triggerPostAction = (item, kind, btnNode) => {
    const idx = items.indexOf(item);
    if (kind === 'comment') { if (idx >= 0) showViewer(idx, true); return; }
    if (kind === 'share') { copyPostLink(item.link); return; }
    if (item._acting) return;
    item._acting = true;
    ensureArticle(item, (art, restore, reason) => {
      try {
        if (!art) {
          lastLikeError = `${kind}:${reason || 'missing'}`;
          if (reason === 'busy') return toast('Đang xử lý bài trước đó, thử lại sau 1 giây');
          if (reason === 'no-article') return toast('Trang này xem dạng lưới nhanh, hãy bấm mở chi tiết bài để tương tác');
          return toast('Bài viết đã bị gỡ khỏi bảng tin, hãy mở chi tiết bài để tương tác');
        }
        const ctrl = findActionBtn(art, kind);
        if (!ctrl) {
          lastLikeError = `${kind}:no-btn`;
          restore?.();
          toast('Không tìm thấy nút tương tác trên bài gốc, bấm "Xem chi tiết & bình luận"');
          return;
        }
        lastLikeError = '';
        dispatchRealClick(ctrl);
        if (restore) setTimeout(restore, 160);
        if (kind === 'like') {
          item.liked = !item.liked;
          item.likes = bumpCount(item.likes, item.liked ? 1 : -1);
          const sync = (b) => {
            if (!b) return;
            b.classList.toggle('gv-act-liked', item.liked);
            const lt = item.liked ? 'Bỏ thích' : 'Thích bài viết';
            b.title = lt; b.setAttribute('aria-label', lt);
            setBtnLabel(b, item.likes || '');
          };
          sync(btnNode); sync(item.tileLikeBtn);
          scheduleSave();
          toast(item.liked ? 'Đã thích bài viết' : 'Đã bỏ thích');
        } else if (kind === 'save') {
          item.saved = !item.saved;
          const sync = (b) => {
            if (!b) return;
            b.classList.toggle('gv-act-saved', item.saved);
            const st = item.saved ? 'Bỏ lưu' : 'Lưu bài viết';
            b.title = st; b.setAttribute('aria-label', st);
          };
          sync(btnNode); sync(item.tileSaveBtn);
          scheduleSave();
          toast(item.saved ? 'Đã lưu bài viết' : 'Đã bỏ lưu');
        } else if (kind === 'repost') {
          item.reposts = bumpCount(item.reposts, 1);
          setBtnLabel(btnNode, item.reposts || '');
          if (btnNode !== item.tileRepostBtn) setBtnLabel(item.tileRepostBtn, item.reposts || '');
          scheduleSave();
          toast('Đã gửi thao tác đăng lại');
        }
      } finally {
        item._acting = false;
      }
    });
  };

  // --- Navigation & Shell actions ---
  const closeAcctPop = () => {
    if (acctOutsideTimer) { clearTimeout(acctOutsideTimer); acctOutsideTimer = 0; }
    if (acctOutsideFn) { removeEventListener('mousedown', acctOutsideFn); acctOutsideFn = null; }
    acctPop?.remove();
    acctPop = null;
    acctBtn?.setAttribute('aria-expanded', 'false');
  };

  const renderAcctPop = () => {
    if (!acctPop) return;
    acctPop.replaceChildren();
    acctPop.appendChild(el('div', 'gv-acct-head', 'Chuyển tài khoản'));
    const fallbackUser = myName();
    const list = (Array.isArray(accountsState.items) && accountsState.items.length)
      ? accountsState.items
      : [{ id: 1, username: fallbackUser, label: fallbackUser ? `Tài khoản 1 (@${fallbackUser})` : 'Tài khoản 1' }];
    const currentId = accountsState.current || 1;
    const maxCount = accountsState.max || 9;

    for (let i = 0; i < list.length; i++) {
      const acc = list[i];
      const active = acc.id === currentId;
      const row = el('button', active ? 'gv-acct-row gv-acct-row-on' : 'gv-acct-row');
      row.type = 'button';
      row.setAttribute('role', 'menuitemradio');
      row.setAttribute('aria-checked', String(active));
      const left = el('div', 'gv-acct-left');
      const avText = acc.username ? acc.username.slice(0, 1).toUpperCase() : String(acc.id);
      left.appendChild(el('span', 'gv-acct-avatar', avText));
      const meta = el('div', 'gv-acct-meta');
      meta.append(
        el('span', 'gv-acct-name', `Tài khoản ${acc.id}`),
        el('span', 'gv-acct-sub', acc.username ? `@${acc.username}` : 'Chưa đăng nhập / đang tải'),
      );
      left.appendChild(meta);
      const right = el('div', 'gv-acct-right');
      right.appendChild(el('span', '', `⌘${acc.id}`));
      if (active) {
        const chk = el('span', 'gv-acct-check');
        chk.appendChild(icon('check', 15, 2));
        right.appendChild(chk);
      }
      row.append(left, right);
      row.onclick = (e) => {
        e.stopPropagation();
        closeAcctPop();
        if (!active && RE_IG_HOST.test(location.hostname)) {
          sendScheme(`gridview-acct://switch?id=${acc.id}`);
        } else if (!active) {
          toast(`Chuyển sang Tài khoản ${acc.id}`);
        }
      };
      acctPop.appendChild(row);
    }
    acctPop.appendChild(el('div', 'gv-acct-sep'));
    const addBtn = button({
      iconName: 'plus',
      label: list.length >= maxCount ? `Đã đạt tối đa ${maxCount} tài khoản` : 'Thêm tài khoản',
      cls: 'gv-acct-add',
      title: 'Đăng nhập thêm tài khoản Instagram riêng biệt',
      onclick: () => {
        if (list.length >= maxCount) return;
        closeAcctPop();
        if (RE_IG_HOST.test(location.hostname)) sendScheme('gridview-acct://add');
        else toast('Đang mở cửa sổ đăng nhập tài khoản mới');
      },
    });
    if (list.length >= maxCount) addBtn.disabled = true;
    acctPop.appendChild(addBtn);
  };

  const syncAcctBtnTitle = () => {
    if (!acctBtn) return;
    const active = accountsState.items?.find((a) => a.id === accountsState.current);
    const label = active?.username
      ? `Chuyển tài khoản (đang ở @${active.username})`
      : `Chuyển tài khoản (Tài khoản ${accountsState.current || 1})`;
    acctBtn.title = label;
    acctBtn.setAttribute('aria-label', label);
  };

  const setAccounts = (data) => {
    if (!data || typeof data !== 'object') return;
    accountsState = {
      current: Number(data.current) || 1,
      max: Number(data.max) || 9,
      items: Array.isArray(data.items) ? data.items : [],
    };
    syncAcctBtnTitle();
    if (acctPop) renderAcctPop();
  };

  const openAcctPop = () => {
    if (acctPop) { closeAcctPop(); return; }
    closeSearchPop();
    ensureShell();
    if (RE_IG_HOST.test(location.hostname)) sendScheme('gridview-acct://list');
    const pop = el('div', dark ? 'gv-vars gv-acct-pop' : 'gv-vars gv-light gv-acct-pop');
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Chuyển tài khoản Instagram');
    acctPop = pop;
    renderAcctPop();
    document.body.appendChild(pop);
    if (acctBtn) {
      acctBtn.setAttribute('aria-expanded', 'true');
      const r = acctBtn.getBoundingClientRect();
      const left = Math.min(Math.max(12, r.right - 276), Math.max(12, innerWidth - 288));
      pop.style.left = `${left}px`;
      pop.style.top = `${Math.max(62, r.bottom + 12)}px`;
    }
    acctOutsideFn = (e) => {
      if (!acctPop) { closeAcctPop(); return; }
      if (!acctPop.contains(e.target) && !acctBtn?.contains(e.target)) closeAcctPop();
    };
    acctOutsideTimer = setTimeout(() => {
      acctOutsideTimer = 0;
      if (acctPop === pop && acctOutsideFn) addEventListener('mousedown', acctOutsideFn);
    }, 0);
  };

  const closeSearchPop = () => {
    if (searchOutsideTimer) { clearTimeout(searchOutsideTimer); searchOutsideTimer = 0; }
    if (searchOutsideFn) { removeEventListener('mousedown', searchOutsideFn); searchOutsideFn = null; }
    searchPop?.remove();
    searchPop = null;
  };
  const openMessages = () => {
    if (RE_IG_HOST.test(location.hostname)) {
      sendScheme('gridview-dm://open');
      return;
    }
    go('/direct/inbox/');
  };

  const openSearchPop = () => {
    if (searchPop) { closeSearchPop(); return; }
    closeAcctPop();
    ensureShell();
    let tab = 'all';
    const pop = el('div', dark ? 'gv-vars gv-search-pop' : 'gv-vars gv-light gv-search-pop');
    searchPop = pop;
    const form = document.createElement('form');
    form.className = 'gv-search-form'; form.style.maxWidth = 'none';
    const box = el('div', 'gv-search-box');
    box.appendChild(icon('explore', 15));
    const input = document.createElement('input');
    input.className = 'gv-search-input'; input.type = 'search';
    input.placeholder = 'Tìm tài khoản, #hashtag hoặc địa điểm';
    input.setAttribute('aria-label', 'Tìm kiếm Instagram');
    box.appendChild(input);
    form.append(box, button({ label: 'Tìm', cls: 'gv-comment-send', title: 'Mở kết quả tìm kiếm', onclick: () => form.requestSubmit() }));

    const tabs = el('div', 'gv-search-tabs');
    const tabBtns = [];
    const TAB_DEF = [
      ['all', 'Tất cả', 'Nhập @ten, #tag hoặc từ khoá'],
      ['people', 'Người', 'Đi thẳng tới trang cá nhân @username'],
      ['tags', 'Hashtag', 'Mở lưới bài viết theo #hashtag'],
      ['places', 'Địa điểm', 'Nhấn Tìm hoặc Enter để mở địa điểm'],
    ];
    const hintText = el('span', '', TAB_DEF[0][2]);
    const quickLink = button({ label: 'Khám phá', cls: 'gv-link-btn', title: 'Mở trang Khám phá dạng lưới', onclick: () => {
      closeSearchPop(); rememberGrid(true);
      go(tab === 'places' ? '/explore/locations/' : '/explore/');
    } });
    const selectTab = (id) => {
      tab = id;
      const def = TAB_DEF.find((t) => t[0] === id);
      hintText.textContent = def?.[2] || '';
      const qSpan = quickLink.querySelector('span');
      if (qSpan) qSpan.textContent = id === 'places' ? 'Mở địa điểm' : 'Khám phá';
      for (const [tid, b] of tabBtns) b.classList.toggle('gv-stab-on', tid === id);
      input.focus();
    };
    for (const [id, label] of TAB_DEF) {
      const b = button({ label, cls: `gv-stab ${id === tab ? 'gv-stab-on' : ''}`, title: label, onclick: () => selectTab(id) });
      tabBtns.push([id, b]); tabs.appendChild(b);
    }
    const hint = el('div', 'gv-search-hint');
    hint.append(hintText, quickLink);
    form.onsubmit = (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      closeSearchPop(); rememberGrid(true);
      if (tab === 'places') go('/explore/locations/');
      else if (!raw) go('/explore/');
      else if (tab === 'tags' || raw.startsWith('#')) go(`/explore/tags/${encodeURIComponent(raw.replace(/^#/, '').trim())}/`);
      else go(`/${encodeURIComponent(raw.replace(/^@/, '').trim())}/`);
    };
    pop.append(form, tabs, hint);
    document.body.appendChild(pop);
    input.focus();

    searchOutsideFn = (e) => {
      if (!searchPop) { closeSearchPop(); return; }
      if (!searchPop.contains(e.target) && !navEl?.contains(e.target)) closeSearchPop();
    };
    searchOutsideTimer = setTimeout(() => {
      searchOutsideTimer = 0;
      if (searchPop === pop && searchOutsideFn) addEventListener('mousedown', searchOutsideFn);
    }, 0);
  };

  const go = (path) => {
    if (!path) return;
    closeSearchPop();
    saveSnapshot();
    location.assign(path);
  };

  const myName = () => {
    const links = document.querySelectorAll('a[href]');
    let fallback = null;
    for (let i = 0; i < links.length; i++) {
      const a = links[i];
      if (insideOurs(a) || a.closest('article') || !a.querySelector('img')) continue;
      const u = userFrom(a);
      if (!u || RESERVED.has(u.toLowerCase())) continue;
      const txt = a.textContent.trim();
      const aria = (a.getAttribute('aria-label') || '').trim();
      if (RE_PROFILE_LABEL.test(txt) || RE_PROFILE_LABEL.test(aria)) {
        try { localStorage.setItem('gridview-me', u); } catch {}
        return u;
      }
      if (!fallback && !a.closest('main') && (a.closest('nav') || a.closest('[role="navigation"]') || a.closest('header'))) {
        fallback = u;
      }
    }
    if (fallback) { try { localStorage.setItem('gridview-me', fallback); } catch {} return fallback; }
    try { return localStorage.getItem('gridview-me'); } catch { return null; }
  };

  const reportAccountName = (name) => {
    if (!name || name === reportedUser || !RE_VALID_USER.test(name)) return;
    reportedUser = name;
    if (RE_IG_HOST.test(location.hostname)) sendScheme('gridview-user://set?u=' + encodeURIComponent(name));
  };

  const goMine = (suffix) => {
    const name = myName();
    if (name) { rememberGrid(true); return go(`/${name}/${suffix}`); }
    setShellMode('page');
    toast('Chưa nhận ra tài khoản, hãy bấm Trang cá nhân trên menu Instagram');
  };

  const findCreateControl = () => document.querySelector(RE_CREATE_LABEL)?.closest('a,button,[role="button"],[role="link"]') || null;
  const createPost = () => {
    const c = findCreateControl();
    setShellMode('page');
    if (!c) return toast('Không tìm thấy nút Tạo, hãy bấm trên menu Instagram');
    setTimeout(() => c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })), 80);
  };

  // --- Extraction ---
  const details = (article) => {
    if (!article) return {};
    const anchors = article.querySelectorAll('header a[href], a[href]');
    let author = '';
    for (let i = 0; i < anchors.length; i++) {
      const u = userFrom(anchors[i]);
      if (u && !RESERVED.has(u.toLowerCase())) { author = u; break; }
    }
    let caption = article.querySelector('h1')?.textContent?.trim() || '';
    if (!caption) {
      const spans = article.querySelectorAll('span[dir="auto"]');
      for (let i = 0; i < spans.length; i++) {
        const t = spans[i].textContent.trim();
        if (t.length > 20 && t !== author && t.length > caption.length) caption = t;
      }
    }
    // Prefer the post's own <time> outside comment lists (ul/li), falling back to the first <time>.
    const times = article.querySelectorAll('time');
    let timeEl = null;
    for (let i = 0; i < times.length; i++) {
      if (!times[i].closest('ul')) { timeEl = times[i]; break; }
    }
    if (!timeEl) timeEl = times[0] || null;
    const date = timeEl?.getAttribute('datetime');
    return { author, time: timeEl?.textContent.trim() || (date ? new Date(date).toLocaleDateString('vi-VN') : ''), caption };
  };

  const extractUsername = (text) => {
    if (!text) return null;
    const clean = text.trim();
    let m = RE_EN_ALT_USER.exec(clean);
    if (m && !RESERVED.has(m[1].toLowerCase())) return m[1];
    m = RE_VI_ALT_USER.exec(clean);
    if (m && !RESERVED.has(m[1].toLowerCase()) && !RE_VI_STOP.test(m[1])) return m[1];
    m = RE_EN_ARIA_USER.exec(clean);
    if (m && !RESERVED.has(m[1].toLowerCase())) return m[1];
    if (RE_VALID_USER.test(clean) && !RESERVED.has(clean.toLowerCase())) return clean;
    return null;
  };

  const collectStories = () => {
    if (!tray || location.pathname !== '/') return;
    const cands = document.querySelectorAll('main [role="button"],main button,main [role="menuitem"],main ul li a[href*="/stories/"],[role="menu"] [role="button"]');
    for (let i = 0; i < cands.length; i++) {
      const node = cands[i];
      if (insideOurs(node) || node.closest('article')) continue;
      const img = node.querySelector('img');
      const src = sourceOf(img);
      if (!src) continue;
      const aria = node.getAttribute('aria-label') || '';
      const li = node.closest('li');
      const hasRing = !!(node.querySelector('canvas') || node.parentElement?.querySelector('canvas') || li?.querySelector('canvas'))
        || RE_STORY_HINT.test(aria) || (node.getAttribute('href') || '').includes('/stories/');
      if (!hasRing) continue;
      let name = extractUsername(aria) || extractUsername(img.alt)
        || extractUsername(RE_STORIES_HREF.exec(node.getAttribute('href') || '')?.[1]);
      if (!name) {
        const subs = node.querySelectorAll('span,div');
        for (let j = 0; j < subs.length; j++) {
          if (subs[j].childNodes.length === 1) {
            name = extractUsername(subs[j].textContent);
            if (name) break;
          }
        }
      }
      if (!name) name = extractUsername(li?.textContent) || extractUsername(node.textContent);
      if (name) appendStoryNode(name, src);
    }
  };

  const postImages = () => {
    const raw = document.querySelectorAll('article img,main a[href*="/p/"] img,main a[href*="/reel/"] img');
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const img = raw[i];
      if (insideOurs(img) || img.naturalWidth < 300 || !sourceOf(img)) continue;
      if (img.closest('[aria-hidden="true"]') || RE_AVATAR_ALT.test(img.alt || '') || (img.closest('header') && img.closest('article'))) continue;
      const r = img.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.width < 120 || r.height < 120)) continue;
      out.push(img);
    }
    return out;
  };

  // --- Rendering ---
  const updateCount = () => { if (countEl) countEl.textContent = `${items.length} ảnh`; };

  const hideViewer = () => { viewer?.remove(); viewer = null; };

  const showViewer = (index, focusComment = false) => {
    if (!items.length) return;
    hideViewer();
    current = (index + items.length) % items.length;
    const item = items[current];
    viewer = el('div', dark ? 'gv-vars gv-viewer' : 'gv-vars gv-light gv-viewer');
    viewer.setAttribute('role', 'dialog'); viewer.setAttribute('aria-modal', 'true');
    viewer.onclick = (e) => { if (e.target === viewer) hideViewer(); };

    const card = el('div', 'gv-modal-post');
    const mediaBox = el('div', 'gv-modal-media');
    if (item.isVideo && item.videoUrl) {
      const v = document.createElement('video');
      v.src = item.videoUrl; v.poster = item.url; v.controls = true; v.autoplay = true; v.playsInline = true;
      mediaBox.appendChild(v);
    } else {
      const img = document.createElement('img');
      img.src = item.url; img.alt = item.info?.author ? `Ảnh của ${item.info.author}` : 'Ảnh Instagram';
      mediaBox.appendChild(img);
    }
    if (items.length > 1) {
      mediaBox.append(
        button({ iconName: 'back', cls: 'gv-nav-arrow gv-nav-prev', title: 'Ảnh trước (←)', onclick: () => showViewer(current - 1) }),
        button({ iconName: 'next', cls: 'gv-nav-arrow gv-nav-next', title: 'Ảnh sau (→)', onclick: () => showViewer(current + 1) }),
      );
    }

    const side = el('div', 'gv-modal-side');
    const head = el('div', 'gv-modal-header');
    const authorBox = el('div', 'gv-modal-author');
    authorBox.append(el('span', 'gv-author', item.info?.author ? `@${item.info.author}` : 'Instagram'), el('span', 'gv-time', item.info?.time || `${current + 1} / ${items.length}`));
    head.append(authorBox, button({ iconName: 'close', cls: 'gv-icon-btn', title: 'Đóng (Esc)', onclick: hideViewer }));

    const body = el('div', 'gv-modal-body');
    if (item.info?.caption) body.appendChild(el('p', 'gv-modal-caption', item.info.caption));
    else body.appendChild(el('span', 'gv-empty-meta', 'Không có chú thích cho bài viết này'));

    const appendCommentEl = (list, c) => {
      const row = el('div', 'gv-modal-comment');
      if (c.author) row.appendChild(el('b', '', c.author));
      row.appendChild(document.createTextNode(c.text));
      if (c.time) row.appendChild(el('span', 'gv-time', c.time));
      list.appendChild(row);
    };
    const liveComments = readComments(findArticleFor(item), item.info?.author, item.info?.caption);
    const merged = [...liveComments];
    const seenComments = new Set(liveComments.map((c) => `${c.author}:${c.text}`));
    if (Array.isArray(item.localComments)) {
      for (let i = 0; i < item.localComments.length; i++) {
        const c = item.localComments[i];
        const k = `${c.author}:${c.text}`;
        if (!seenComments.has(k)) { seenComments.add(k); merged.push(c); }
      }
    }
    let commentsList = null;
    if (merged.length) {
      commentsList = el('div', 'gv-modal-comments');
      for (let i = 0; i < merged.length; i++) appendCommentEl(commentsList, merged[i]);
      body.appendChild(commentsList);
    }

    const foot = el('div', 'gv-modal-foot');
    const actBar = el('div', 'gv-modal-actions-bar');
    const leftActs = el('div', 'gv-actions-left');
    const rightActs = el('div', 'gv-actions-right');
    const likeDock = button({ iconName: 'notifications', label: item.likes || '', cls: `gv-act ${item.liked ? 'gv-act-liked' : ''}`.trim(), title: item.liked ? 'Bỏ thích' : 'Thích bài viết', onclick: () => triggerPostAction(item, 'like', likeDock) });
    const commentDock = button({ iconName: 'messages', label: item.comments || '', cls: 'gv-act', title: 'Nhập bình luận', onclick: () => commentInput.focus() });
    const shareDock = button({ iconName: 'share', label: item.shares || '', cls: 'gv-act', title: 'Sao chép liên kết chia sẻ', onclick: () => triggerPostAction(item, 'share', shareDock) });
    leftActs.append(likeDock, commentDock, shareDock);
    if (item.hasRepost) {
      const repostDock = button({ iconName: 'repost', label: item.reposts || '', cls: 'gv-act', title: 'Đăng lại', onclick: () => triggerPostAction(item, 'repost', repostDock) });
      leftActs.appendChild(repostDock);
    }
    const saveDock = button({ iconName: 'saved', cls: `gv-act ${item.saved ? 'gv-act-saved' : ''}`.trim(), title: item.saved ? 'Bỏ lưu' : 'Lưu bài viết', onclick: () => triggerPostAction(item, 'save', saveDock) });
    rightActs.append(saveDock, button({ iconName: 'download', cls: 'gv-act', title: 'Tải về Downloads (⌘S)', onclick: () => download(item.videoUrl || item.url) }));
    actBar.append(leftActs, rightActs);

    const form = document.createElement('form');
    form.className = 'gv-comment-form';
    const commentInput = document.createElement('input');
    commentInput.type = 'text'; commentInput.className = 'gv-comment-input';
    commentInput.placeholder = 'Viết bình luận…'; commentInput.setAttribute('aria-label', 'Viết bình luận');
    const sendBtn = button({ label: 'Đăng', cls: 'gv-comment-send', title: 'Gửi bình luận', onclick: () => form.requestSubmit() });
    form.append(commentInput, sendBtn);
    let sending = false;
    form.onsubmit = (e) => {
      e.preventDefault();
      if (sending) return;
      const val = commentInput.value.trim();
      if (!val) return;
      sending = true; sendBtn.disabled = true;
      submitInlineComment(item, val, (ok, reason) => {
        sending = false; sendBtn.disabled = false;
        if (ok) {
          const entry = { author: myName() || 'Bạn', text: val, time: 'Vừa xong' };
          if (!Array.isArray(item.localComments)) item.localComments = [];
          item.localComments.push(entry);
          if (item.localComments.length > 10) item.localComments.shift();
          item.comments = item.comments ? bumpCount(item.comments, 1) : '1';
          setBtnLabel(commentDock, item.comments);
          setBtnLabel(item.tileCommentBtn, item.comments);
          if (!commentsList) { commentsList = el('div', 'gv-modal-comments'); body.appendChild(commentsList); }
          appendCommentEl(commentsList, entry);
          body.scrollTop = body.scrollHeight;
          commentInput.value = '';
          scheduleSave();
          toast('Đã gửi bình luận');
        } else if (reason === 'disabled') {
          toast('Nút Đăng chưa sẵn sàng trên bài gốc, bấm "Xem chi tiết & bình luận"');
        } else {
          toast('Không tìm thấy ô bình luận trực tiếp, bấm "Xem chi tiết & bình luận"');
        }
      });
    };

    const sub = el('div', 'gv-modal-sublink');
    sub.appendChild(el('span', '', `${current + 1} / ${items.length}`));
    if (item.link) sub.appendChild(button({ label: 'Xem chi tiết & bình luận', cls: 'gv-link-btn', title: 'Mở trang bài viết trong app', onclick: () => { hideViewer(); go(item.link); } }));

    foot.append(actBar, form, sub);
    side.append(head, body, foot);
    card.append(mediaBox, side);
    viewer.appendChild(card);
    document.body.appendChild(viewer);
    if (focusComment) setTimeout(() => commentInput.focus(), 50);
  };

  const addTile = (item) => {
    if (items.length >= MAX_MEMORY_ITEMS) return;
    const index = items.push(item) - 1;
    grid.querySelector('.gv-empty-state')?.remove();

    const tile = el('div', 'gv-tile');
    tile.setAttribute('role', 'article');
    const media = el('div', 'gv-media');
    const img = document.createElement('img');
    img.src = item.url; img.loading = 'lazy'; img.decoding = 'async';
    img.alt = item.info?.author ? `Ảnh của ${item.info.author}` : '';
    media.appendChild(img);

    if (item.isCarousel || item.isVideo) {
      const badges = el('div', 'gv-badges');
      const b = el('span', 'gv-badge');
      b.appendChild(icon(item.isVideo ? 'video' : 'carousel', 12, 1.8));
      badges.appendChild(b); media.appendChild(badges);
    }
    media.appendChild(button({ iconName: 'download', cls: 'gv-dl-btn', title: 'Tải ảnh/video về Downloads', onclick: () => download(item.videoUrl || item.url) }));

    const text = el('div', 'gv-info');
    const top = el('div', 'gv-info-top');
    if (item.info?.author || item.info?.time) {
      const meta = el('div', 'gv-meta');
      if (item.info.author) meta.appendChild(el('span', 'gv-author', item.info.author));
      if (item.info.time) meta.appendChild(el('span', 'gv-time', item.info.time));
      top.appendChild(meta);
    }
    if (item.info?.caption) top.appendChild(el('p', 'gv-caption', item.info.caption));
    else if (!item.info?.author && !item.info?.time) top.appendChild(el('span', 'gv-empty-meta', 'Bấm để xem ảnh lớn'));
    text.appendChild(top);

    const actions = el('div', 'gv-actions-row');
    const leftActs = el('div', 'gv-actions-left');
    const rightActs = el('div', 'gv-actions-right');
    const likeBtn = button({ iconName: 'notifications', label: item.likes || '', cls: `gv-act ${item.liked ? 'gv-act-liked' : ''}`.trim(), title: item.liked ? 'Bỏ thích' : 'Thích bài viết', onclick: () => triggerPostAction(item, 'like', likeBtn) });
    const commentBtn = button({ iconName: 'messages', label: item.comments || '', cls: 'gv-act', title: 'Bình luận (mở trong app)', onclick: () => triggerPostAction(item, 'comment', commentBtn) });
    const shareBtn = button({ iconName: 'share', label: item.shares || '', cls: 'gv-act', title: 'Sao chép liên kết chia sẻ', onclick: () => triggerPostAction(item, 'share', shareBtn) });
    leftActs.append(likeBtn, commentBtn, shareBtn);
    item.tileLeftActs = leftActs;
    item.tileCommentBtn = commentBtn;
    item.tileShareBtn = shareBtn;
    if (item.hasRepost) {
      const repostBtn = button({ iconName: 'repost', label: item.reposts || '', cls: 'gv-act', title: 'Đăng lại', onclick: () => triggerPostAction(item, 'repost', repostBtn) });
      item.tileRepostBtn = repostBtn;
      leftActs.appendChild(repostBtn);
    }
    const saveBtn = button({ iconName: 'saved', cls: `gv-act ${item.saved ? 'gv-act-saved' : ''}`.trim(), title: item.saved ? 'Bỏ lưu' : 'Lưu bài viết', onclick: () => triggerPostAction(item, 'save', saveBtn) });
    rightActs.append(saveBtn, button({ iconName: 'download', cls: 'gv-act', title: 'Tải về Downloads', onclick: () => download(item.videoUrl || item.url) }));
    item.tileLikeBtn = likeBtn; item.tileSaveBtn = saveBtn;
    actions.append(leftActs, rightActs);
    text.appendChild(actions);

    tile.onclick = () => showViewer(index, false);
    tile.append(media, text);
    grid.appendChild(tile);
    updateCount();
  };

  // --- Auto-load & Coalesced Collection ---
  const setMoreLabel = (busy) => {
    loadingMore = busy;
    if (!moreBtn) return;
    const s = moreBtn.querySelector('span');
    const text = paused ? 'Đang tạm dừng làm mới' : (busy ? 'Đang tải thêm…' : 'Tải thêm ảnh');
    if (s) s.textContent = text; else moreBtn.textContent = text;
    moreBtn.setAttribute('aria-busy', String(busy));
  };

  const needsMoreContent = () => {
    if (!gridLayer || shellMode !== 'grid') return false;
    return gridLayer.scrollHeight <= gridLayer.clientHeight + 80
      || gridLayer.scrollTop + gridLayer.clientHeight >= gridLayer.scrollHeight - 420;
  };

  const scrollFeed = (nudge) => {
    if (seekingArticle) return;
    const scroller = document.scrollingElement || document.documentElement;
    const maxTop = Math.max(0, scroller.scrollHeight - innerHeight);
    if (nudge && scroller.scrollTop >= maxTop - 80 && maxTop > 200) {
      window.scrollTo(0, Math.max(0, maxTop - 280));
      setTimeout(() => {
        if (seekingArticle) return;
        window.scrollTo(0, document.documentElement.scrollHeight);
        window.dispatchEvent(new Event('scroll'));
      }, 90);
    } else {
      window.scrollTo(0, Math.min(scroller.scrollHeight, scroller.scrollTop + innerHeight * 0.9));
      window.dispatchEvent(new Event('scroll'));
    }
    const mains = document.getElementsByTagName('main');
    for (let i = 0; i < mains.length; i++) {
      if (!insideOurs(mains[i]) && mains[i].scrollHeight > mains[i].clientHeight + 40) {
        mains[i].scrollTop = mains[i].scrollHeight;
      }
    }
  };

  const loadMore = (manual = false) => {
    if (shellMode !== 'grid' || !gridLayer || seekingArticle || (paused && !manual)) return;
    const now = Date.now();
    const waitMs = stallCount > 0 ? 1200 : 850;
    if (manual) stallCount = 0;
    else if (now - lastLoadAt < waitMs || stallCount >= MAX_AUTO_STALLS) return;
    if (!manual && lastLoadAt > 0 && items.length === lastCountAtLoad) stallCount += 1;
    else stallCount = 0;
    lastLoadAt = now; lastCountAtLoad = items.length;
    setMoreLabel(true);
    scrollFeed(stallCount > 0);
  };

  const relinkArticles = () => {
    let anyChanged = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.code) continue;
      if (!it.article?.isConnected) {
        it.article = null;
        if (!findArticleFor(it)) continue;
      }
      const st = readPostState(it.article);
      let changed = false;
      if (st.likes && st.likes !== it.likes) { it.likes = st.likes; changed = true; }
      if (st.comments && st.comments !== it.comments) { it.comments = st.comments; changed = true; }
      if (st.reposts && st.reposts !== it.reposts) { it.reposts = st.reposts; changed = true; }
      if (st.shares && st.shares !== it.shares) { it.shares = st.shares; changed = true; }
      if (st.hasRepost && !it.hasRepost) { it.hasRepost = true; changed = true; }
      if (st.liked !== it.liked) { it.liked = st.liked; changed = true; }
      if (st.saved !== it.saved) { it.saved = st.saved; changed = true; }
      if (changed) { syncTileState(it); anyChanged = true; }
    }
    if (anyChanged) scheduleSave();
  };

  const collect = () => {
    if (shellMode !== 'grid' || !gridLayer || document.hidden || seekingArticle) return;
    statsRuns += 1;
    if (paused && items.length > 0) { relinkArticles(); return; }
    const before = items.length;
    collectStories();
    const imgs = postImages();
    const scroller = document.scrollingElement || document.documentElement;
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      const url = sourceOf(img);
      const key = canonicalMediaKey(url);
      if (seen.has(key)) continue;
      const article = img.closest('article');
      const anchor = img.closest('a[href*="/p/"],a[href*="/reel/"]') || article?.querySelector('a[href*="/p/"],a[href*="/reel/"]');
      const link = anchor?.href;
      const code = shortcodeFrom(link);
      if (code && seenPosts.has(code)) continue;
      seen.add(key);
      if (code) seenPosts.add(code);
      const videoEl = article?.querySelector('video') || anchor?.querySelector('video');
      const st = readPostState(article);
      let feedScrollY;
      if (article) {
        const rect = article.getBoundingClientRect?.();
        feedScrollY = rect ? Math.max(0, scroller.scrollTop + rect.top - innerHeight * 0.2) : scroller.scrollTop;
      }
      addTile({
        url, link, code, article, info: details(article),
        feedScrollY,
        isVideo: !!videoEl || (link || '').includes('/reel/'),
        videoUrl: sourceOf(videoEl),
        isCarousel: !!article?.querySelector(RE_CAROUSEL),
        ...st,
      });
    }
    if (items.length > before) {
      stallCount = 0; lastCountAtLoad = items.length;
      scheduleSave();
      if (!needsMoreContent()) setMoreLabel(false);
    } else if (loadingMore && stallCount >= MAX_AUTO_STALLS) {
      setMoreLabel(false);
    }
    if (needsMoreContent()) loadMore(false);
  };

  // Coalesced MutationObserver scheduler (replaces 450ms/800ms continuous polling storms)
  const scheduleWork = () => {
    if (collectTimer || document.hidden) return;
    collectTimer = setTimeout(() => {
      collectTimer = 0;
      if (collectRaf) return;
      collectRaf = requestAnimationFrame(() => {
        collectRaf = 0;
        syncShell();
        if (shellMode === 'grid') collect();
        else if (shellMode === 'page' && RE_POST_DETAIL.test(location.pathname)) hideIgChromeOnPost();
      });
    }, 180);
  };

  const renderContextBar = () => {
    if (!contextBar) return;
    contextBar.replaceChildren();
    const p = location.pathname;
    const prof = profilePathMatch(p);
    if (p.startsWith('/explore')) {
      const box = el('div', 'gv-context');
      const form = document.createElement('form'); form.className = 'gv-search-form';
      const sb = el('div', 'gv-search-box'); sb.appendChild(icon('explore', 15));
      const inp = document.createElement('input'); inp.className = 'gv-search-input'; inp.type = 'search';
      inp.placeholder = 'Tìm tài khoản (@ten) hoặc #hashtag'; inp.setAttribute('aria-label', 'Tìm tài khoản hoặc hashtag');
      const tagMatch = p.match(/^\/explore\/tags\/([^/]+)/);
      if (tagMatch) inp.value = '#' + decodeURIComponent(tagMatch[1]);
      sb.appendChild(inp); form.append(sb, button({ label: 'Đi tới', cls: 'gv-btn-soft', title: 'Mở trang tìm kiếm', onclick: () => form.requestSubmit() }));
      form.onsubmit = (e) => {
        e.preventDefault();
        const q = inp.value.trim(); if (!q) return;
        if (q.startsWith('#')) go(`/explore/tags/${encodeURIComponent(q.slice(1).trim())}/`);
        else go(`/${encodeURIComponent(q.replace(/^@/, ''))}/`);
      };
      box.appendChild(form);
      if (tagMatch) box.appendChild(el('span', 'gv-time', `Đang xem #${decodeURIComponent(tagMatch[1])}`));
      contextBar.appendChild(box);
      return;
    }
    if (prof) {
      const box = el('div', 'gv-context');
      const head = el('div', 'gv-profile-head');
      const igAv = [...document.querySelectorAll('main header img')].find((i) => !insideOurs(i) && sourceOf(i));
      if (igAv) { const av = document.createElement('img'); av.className = 'gv-profile-avatar'; av.src = sourceOf(igAv); av.alt = prof.user; head.appendChild(av); }
      head.appendChild(el('span', 'gv-profile-name', `@${prof.user}`));
      box.appendChild(head);
      const tabs = el('div', 'gv-tabs');
      const me = myName();
      const def = [['posts', 'Bài viết', `/${prof.user}/`], ['reels', 'Reels', `/${prof.user}/reels/`], ['tagged', 'Gắn thẻ', `/${prof.user}/tagged/`]];
      if (me && me.toLowerCase() === prof.user.toLowerCase()) def.splice(2, 0, ['saved', 'Đã lưu', `/${prof.user}/saved/`]);
      for (const [id, label, href] of def) tabs.appendChild(button({ label, cls: `gv-tab ${prof.tab === id ? 'gv-tab-active' : ''}`, title: label, onclick: () => go(href) }));
      box.appendChild(tabs); contextBar.appendChild(box);
    }
  };

  const resetGridData = () => {
    seen.clear(); seenPosts.clear(); stories.clear(); items.length = 0;
    stallCount = 0; lastLoadAt = 0; lastCountAtLoad = 0; loadingMore = false;
    if (grid) {
      const empty = el('div', 'gv-empty-state');
      empty.append(el('strong', '', 'Đang tải ảnh từ Instagram…'), el('span', '', 'Lưới sẽ tự động điền đầy khung màn hình'));
      grid.replaceChildren(empty);
    }
    if (tray) tray.replaceChildren();
    updateCount();
  };

  const layout = () => {
    if (!grid || !gridLayer) return;
    grid.className = `gv-grid gv-${mode}`;
    grid.style.gridTemplateColumns = mode === 'horizontal' ? '1fr' : `repeat(auto-fill,minmax(${size}px,1fr))`;
    gridLayer.querySelector('.gv-main')?.classList.toggle('gv-main-square', mode === 'square');
    if (shell) {
      const btns = shell.querySelectorAll('[data-layout]');
      for (let i = 0; i < btns.length; i++) {
        const active = btns[i].dataset.layout === mode;
        btns[i].classList.toggle('gv-on', active);
        btns[i].setAttribute('aria-pressed', String(active));
      }
    }
    if (needsMoreContent()) loadMore(false);
  };

  const setLayout = (id) => {
    if (!LAYOUT_IDS.has(id)) return;
    mode = id;
    try { localStorage.setItem('gridview-layout', id); } catch {}
    layout();
  };
  const resize = (delta) => { size = Math.min(520, Math.max(140, size + delta)); layout(); };

  const syncThemeIcon = (btn) => {
    btn.replaceChildren(icon(dark ? 'sun' : 'moon', 16));
    const l = dark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối';
    btn.title = l; btn.setAttribute('aria-label', l);
  };
  const toggleTheme = (btn) => {
    dark = !dark;
    const isLight = !dark;
    shell?.classList.toggle('gv-light', isLight);
    gridLayer?.classList.toggle('gv-light', isLight);
    searchPop?.classList.toggle('gv-light', isLight);
    acctPop?.classList.toggle('gv-light', isLight);
    viewer?.classList.toggle('gv-light', isLight);
    if (shellMode === 'page' && RE_POST_DETAIL.test(location.pathname)) {
      document.body.classList.toggle('gv-dark-bg', !isLight);
    }
    if (btn) syncThemeIcon(btn);
    try { localStorage.setItem('gridview-theme', dark ? 'dark' : 'light'); } catch {}
  };

  const syncPauseBtn = () => {
    if (!pauseBtn) return;
    pauseBtn.replaceChildren(icon(paused ? 'play' : 'pause', 16));
    pauseBtn.classList.toggle('gv-btn-paused', paused);
    const l = paused ? 'Đang tạm dừng làm mới (bấm để tiếp tục)' : 'Tạm dừng làm mới bảng tin';
    pauseBtn.title = l; pauseBtn.setAttribute('aria-label', l); pauseBtn.setAttribute('aria-pressed', String(paused));
  };
  const togglePause = () => {
    paused = !paused;
    try { sessionStorage.setItem('gridview-paused', paused ? '1' : ''); } catch {}
    syncPauseBtn(); setMoreLabel(false);
    toast(paused ? 'Đã tạm dừng làm mới để giữ nguyên các bài đang xem' : 'Đã tiếp tục tự động cập nhật bảng tin');
    if (!paused) collect();
  };

  const syncActiveNav = () => {
    if (!navEl) return;
    const p = location.pathname;
    const prof = profilePathMatch(p);
    const me = myName();
    const m = {
      home: p === '/',
      explore: p === '/explore/' || p === '/explore' || p.startsWith('/explore/tags'),
      reels: p.startsWith('/reels'),
      messages: p.startsWith('/direct'),
      notifications: p.startsWith('/notifications'),
      saved: !!(prof && prof.tab === 'saved'),
      places: p.startsWith('/explore/locations'),
      profile: !!(prof && prof.tab !== 'saved' && me && prof.user.toLowerCase() === me.toLowerCase()),
    };
    const btns = navEl.querySelectorAll('[data-nav]');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      b.classList.toggle('gv-nav-active', !!m[b.dataset.nav]);
      if (b.dataset.nav === 'profile') {
        const l = me ? `Trang cá nhân (@${me})` : 'Trang cá nhân';
        b.title = l; b.setAttribute('aria-label', l);
      }
    }
    reportAccountName(me);
  };

  const syncToggleBtn = () => {
    if (!toggleBtn) return;
    const inGrid = shellMode === 'grid';
    toggleBtn.replaceChildren(icon(inGrid ? 'close' : 'grid', 16));
    const l = inGrid ? 'Xem trang Instagram gốc (Cmd+G)' : 'Quay lại dạng lưới (Cmd+G)';
    toggleBtn.title = l; toggleBtn.setAttribute('aria-label', l);
  };

  const clearIgChromeHide = () => {
    const h = document.querySelectorAll('.gv-ig-hide');
    for (let i = 0; i < h.length; i++) h[i].classList.remove('gv-ig-hide');
  };

  const hideIgChromeOnPost = () => {
    const candidates = document.querySelectorAll('svg[aria-label], svg title, a[aria-label]');
    for (let i = 0; i < candidates.length; i++) {
      const node = candidates[i];
      if (insideOurs(node)) continue;
      const label = node.tagName === 'TITLE' ? (node.textContent || '') : (node.getAttribute?.('aria-label') || '');
      if (!RE_SIDEBAR_LABEL.test(label.trim())) continue;
      let cur = node.parentElement;
      for (let d = 0; d < 12 && cur && cur !== document.body; d++) {
        if (cur.tagName === 'MAIN' || insideOurs(cur)) break;
        const cs = getComputedStyle(cur);
        if (cs.position === 'fixed' || cs.position === 'sticky') {
          const r = cur.getBoundingClientRect();
          if (r.left <= 8 && r.width >= 48 && r.width <= 360 && r.height >= 300) { cur.classList.add('gv-ig-hide'); break; }
        }
        cur = cur.parentElement;
      }
    }
    const btns = document.querySelectorAll('div[role="button"],button');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (insideOurs(b) || !RE_MSG_PILL.test((b.textContent || '').trim())) continue;
      const r = b.getBoundingClientRect();
      if (r.right > innerWidth - 180 && r.bottom > innerHeight - 180 && r.width < 320) b.classList.add('gv-ig-hide');
    }
  };

  const pageLooksLight = () => {
    try {
      const m = RE_RGB.exec(getComputedStyle(document.body).backgroundColor || '');
      return m ? (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) > 170 : false;
    } catch { return false; }
  };

  const ensureGridLayer = () => {
    if (gridLayer) return;
    gridLayer = el('div', dark ? 'gv-vars gv-layer' : 'gv-vars gv-light gv-layer');
    contextBar = el('div', 'gv-context-wrap');
    const storiesWrap = el('div', 'gv-stories-wrap');
    tray = el('div', 'gv-stories');
    storiesWrap.appendChild(tray);
    const main = el('div', 'gv-main');
    grid = el('div', 'gv-grid');
    moreBtn = button({ label: 'Tải thêm ảnh', cls: 'gv-more', title: 'Cuộn để tải thêm bài viết', onclick: () => loadMore(true) });
    main.append(grid, moreBtn);
    gridLayer.append(contextBar, storiesWrap, main);
    gridLayer.onscroll = () => {
      scheduleSave();
      if (needsMoreContent()) { stallCount = 0; loadMore(false); }
    };
    gridLayer.addEventListener('wheel', (e) => {
      if (e.deltaY > 12 && needsMoreContent() && !paused) { stallCount = 0; loadMore(false); }
    }, { passive: true });
    document.body.appendChild(gridLayer);
  };

  const ensureShell = () => {
    if (shell) return;
    if (!styled) { addStyles(); styled = true; }
    shell = el('div', dark ? 'gv-vars gv-shell' : 'gv-vars gv-light gv-shell');
    barEl = el('div', 'gv-bar'); barEl.setAttribute('role', 'banner');

    const left = el('div', 'gv-group');
    const brand = el('div', 'gv-brand');
    brand.append(brandMark(), el('span', 'gv-title', 'GridView'));
    countEl = el('span', 'gv-count gv-grid-only', '0 ảnh');
    pauseBtn = button({ iconName: paused ? 'play' : 'pause', cls: 'gv-icon-btn gv-btn-soft', title: 'Tạm dừng làm mới bảng tin', onclick: togglePause });
    syncPauseBtn();
    left.append(
      button({ iconName: 'back', cls: 'gv-icon-btn gv-btn-soft', title: 'Quay lại', onclick: () => { saveSnapshot(); history.back(); } }),
      button({ iconName: 'reload', cls: 'gv-icon-btn gv-btn-soft', title: 'Tải lại', onclick: () => {
        if (paused) return toast('Đang tạm dừng làm mới, bấm Tiếp tục trước khi tải lại');
        try { sessionStorage.removeItem(cacheKey()); } catch {}
        location.reload();
      } }),
      pauseBtn, brand, countEl,
    );

    navEl = el('div', 'gv-capsule');
    navEl.setAttribute('role', 'navigation'); navEl.setAttribute('aria-label', 'Điều hướng Instagram');
    const navItem = (id, ic, title, onclick, extra = '') => {
      const b = button({ iconName: ic, title, cls: `gv-icon-btn ${extra}`.trim(), onclick });
      b.dataset.nav = id; return b;
    };
    navEl.append(
      navItem('home', 'home', 'Trang chủ', () => { closeSearchPop(); rememberGrid(true); go('/'); }),
      navItem('explore', 'explore', 'Tìm kiếm & Khám phá', openSearchPop),
      navItem('reels', 'reels', 'Reels', () => go('/reels/')),
      navItem('messages', 'messages', 'Tin nhắn (cửa sổ cạnh phải)', openMessages),
      navItem('notifications', 'notifications', 'Thông báo', () => go('/notifications/')),
      el('span', 'gv-divider'),
      navItem('saved', 'saved', 'Đã lưu', () => goMine('saved/')),
      navItem('places', 'places', 'Địa điểm', () => go('/explore/locations/')),
      navItem('profile', 'profile', 'Trang cá nhân', () => goMine('')),
      (acctBtn = (() => {
        const b = button({ iconName: 'chevronDown', cls: 'gv-icon-btn gv-acct-btn', title: 'Chuyển tài khoản', onclick: openAcctPop });
        b.setAttribute('aria-haspopup', 'menu');
        b.setAttribute('aria-expanded', 'false');
        b.dataset.nav = 'accounts';
        return b;
      })()),
      navItem('create', 'create', 'Đăng bài', createPost, 'gv-btn-create'),
    );

    const right = el('div', 'gv-group');
    const seg = el('div', 'gv-capsule gv-grid-only');
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Bố cục hiển thị');
    for (const [id, label] of LAYOUTS) {
      const b = button({ label, cls: 'gv-seg', title: `Bố cục ${label}`, onclick: () => setLayout(id) });
      b.dataset.layout = id; seg.appendChild(b);
    }
    const utils = el('div', 'gv-capsule');
    const themeBtn = button({ iconName: dark ? 'sun' : 'moon', cls: 'gv-icon-btn', title: 'Sáng / tối', onclick: () => toggleTheme(themeBtn) });
    syncThemeIcon(themeBtn);
    toggleBtn = button({ iconName: 'close', cls: 'gv-icon-btn', title: 'Xem trang Instagram gốc (Cmd+G)', onclick: () => {
      if (shellMode === 'grid') { rememberGrid(false); setShellMode('page'); }
      else { rememberGrid(true); setShellMode('grid'); }
    } });
    utils.append(
      button({ iconName: 'minus', cls: 'gv-icon-btn gv-grid-only', title: 'Ô nhỏ hơn (Cmd+-)', onclick: () => resize(-40) }),
      button({ iconName: 'plus', cls: 'gv-icon-btn gv-grid-only', title: 'Ô lớn hơn (Cmd+=)', onclick: () => resize(40) }),
      themeBtn, toggleBtn,
    );
    right.append(seg, utils);
    barEl.append(left, navEl, right);
    shell.appendChild(barEl);
    document.body.appendChild(shell);
  };

  const setShellMode = (nextMode) => {
    if (nextMode === 'none') {
      clearTimeout(collectTimer); clearTimeout(saveTimer);
      if (collectRaf) cancelAnimationFrame(collectRaf);
      collectTimer = saveTimer = collectRaf = 0;
      hideViewer(); closeSearchPop(); closeAcctPop(); clearIgChromeHide();
      gridLayer?.remove(); shell?.remove();
      gridLayer = grid = tray = contextBar = moreBtn = shell = barEl = navEl = countEl = toggleBtn = pauseBtn = null;
      gridPath = ''; savedScrollTop = 0;
      document.body.classList.remove('gv-page-active', 'gv-page-stories', 'gv-post-detail', 'gv-dark-bg');
      shellMode = 'none';
      return;
    }
    ensureShell();
    shellMode = nextMode;
    const isStory = routeKind() === 'story';
    const isPostDetail = RE_POST_DETAIL.test(location.pathname);
    shell.classList.toggle('gv-page-mode', nextMode === 'page');
    shell.classList.toggle('gv-story-mode', nextMode === 'page' && isStory);
    const useLightBar = nextMode === 'page' && !isStory ? pageLooksLight() : !dark;
    shell.classList.toggle('gv-light', useLightBar);
    document.body.classList.toggle('gv-page-active', nextMode === 'page' && !isStory && !isPostDetail);
    document.body.classList.toggle('gv-page-stories', nextMode === 'page' && isStory);
    document.body.classList.toggle('gv-post-detail', nextMode === 'page' && isPostDetail);
    document.body.classList.toggle('gv-dark-bg', nextMode === 'page' && isPostDetail && !useLightBar);
    syncActiveNav(); syncToggleBtn();

    if (nextMode === 'grid') {
      clearIgChromeHide();
      ensureGridLayer();
      const sameRoute = gridPath === location.pathname && items.length > 0;
      gridLayer.style.display = '';
      if (sameRoute) {
        layout();
        if (savedScrollTop > 0) requestAnimationFrame(() => { if (gridLayer) gridLayer.scrollTop = savedScrollTop; });
        if (paused) relinkArticles();
        else collect();
      } else {
        gridPath = location.pathname;
        savedScrollTop = 0;
        renderContextBar(); resetGridData();
        const restored = restoreSnapshot();
        layout();
        if (!paused || !restored) collect();
      }
    } else {
      if (gridLayer && gridLayer.style.display !== 'none') savedScrollTop = gridLayer.scrollTop;
      saveSnapshot(); hideViewer();
      if (gridLayer) gridLayer.style.display = 'none';
      if (isPostDetail) { hideIgChromeOnPost(); setTimeout(hideIgChromeOnPost, 450); }
      else clearIgChromeHide();
    }
  };

  const syncShell = () => {
    if (isAuthPage()) { if (shellMode !== 'none') setShellMode('none'); return; }
    const p = location.pathname;
    const changed = p !== lastPath;
    if (changed) lastPath = p;
    const wantGrid = routeKind(p) === 'grid' && !gridOffForRoute();
    if (shellMode === 'none') {
      setShellMode(wantGrid && postImages().length > 0 ? 'grid' : 'page');
      return;
    }
    reportAccountName(myName());
    if (changed) { syncActiveNav(); setShellMode(wantGrid ? 'grid' : 'page'); return; }
    const minPosts = p === '/' ? 3 : 1;
    if (shellMode === 'page' && wantGrid && postImages().length >= minPosts) setShellMode('grid');
  };

  const diagnose = () => {
    const articles = [...document.querySelectorAll('article')].filter((a) => !insideOurs(a));
    const info = articles.map(details);
    const report = [
      'GridView 0.2.0 (Lucide + Event-Driven)',
      `trang: ${location.pathname === '/' ? '/' : location.pathname.split('/').slice(0, 2).join('/')}`,
      `chế độ: ${shellMode}`,
      `tạm dừng: ${paused ? 'có' : 'không'}`,
      `bài viết (article): ${articles.length}`,
      `ảnh hiển thị trên lưới: ${items.length}`,
      `ảnh hợp lệ trong DOM: ${postImages().length}`,
      `có tên: ${info.filter((i) => i.author).length}`,
      `có giờ: ${info.filter((i) => i.time).length}`,
      `có chú thích: ${info.filter((i) => i.caption).length}`,
      `story nhận diện: ${stories.size}`,
      `tài khoản: ${myName() ? 'có' : 'không'}`,
      `nút tạo: ${findCreateControl() ? 'có' : 'không'}`,
      `nút thích DOM: ${items.filter((i) => findActionBtn(findArticleFor(i), 'like')).length}/${items.length}`,
      `có số tim: ${items.filter((i) => !!i.likes).length}/${items.length}`,
      `có feedScrollY: ${items.filter((i) => typeof i.feedScrollY === 'number').length}/${items.length}`,
      `lỗi tương tác cuối: ${lastLikeError || 'không có'}`,
      `nút lưu DOM: ${items.filter((i) => findActionBtn(findArticleFor(i), 'save')).length}/${items.length}`,
      `ô bình luận DOM: ${items.filter((i) => findArticleFor(i)?.querySelector('textarea')).length}/${items.length}`,
      `nhãn nút bài đầu: ${actionRowControls(articles[0]).map((b) => labelOfControl(b) || '?').join(' | ') || 'không có'}`,
      `cuộn lưới: ${gridLayer ? `${gridLayer.scrollHeight}/${gridLayer.clientHeight}` : 'n/a'}`,
      `lượt quét/mutation: ${statsRuns}/${statsMutations}`,
    ].join('\n');
    const box = el('div', 'gv-modal');
    box.appendChild(el('pre', '', report));
    const actions = el('div', 'gv-modal-actions');
    const copy = el('button', 'gv-modal-primary', 'Sao chép');
    copy.onclick = () => navigator.clipboard.writeText(report).then(() => toast('Đã sao chép báo cáo'), () => toast('Hãy bôi đen rồi Cmd+C'));
    const done = el('button', '', 'Đóng');
    done.onclick = () => box.remove();
    actions.append(copy, done); box.appendChild(actions);
    document.body.appendChild(box);
  };

  const save = () => {
    if (viewer) return download(items[current]?.videoUrl || items[current]?.url);
    if (shellMode === 'grid') return toast('Mở một ảnh hoặc bấm nút tải trên ô');
    const media = document.querySelectorAll('img,video');
    let best = null, bestArea = 40000;
    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      if (insideOurs(m)) continue;
      const r = m.getBoundingClientRect();
      const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
        * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (area > bestArea) { bestArea = area; best = m; }
    }
    if (!best) return toast('Không thấy ảnh hay video nào');
    download(sourceOf(best));
  };

  // --- Event listeners (keyboard + SPA navigation + MutationObserver) ---
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && acctPop) { e.preventDefault(); closeAcctPop(); return; }
    if (e.key === 'Escape' && searchPop) { e.preventDefault(); closeSearchPop(); return; }
    if (e.key === 'Escape' && !viewer) {
      const diag = document.querySelector('.gv-modal');
      if (diag) { e.preventDefault(); diag.remove(); return; }
    }
    if (!viewer) return;
    const tag = document.activeElement?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.key !== 'Escape') return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideViewer(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); showViewer(current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); showViewer(current + 1); }
  }, true);

  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    if (typeof orig === 'function') {
      history[fn] = function (...args) {
        const res = orig.apply(this, args);
        scheduleWork();
        return res;
      };
    }
  }
  addEventListener('popstate', scheduleWork);
  addEventListener('pagehide', saveSnapshot);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleWork(); });

  const startObserver = () => {
    if (observer || !document.body) return;
    observer = new MutationObserver((records) => {
      for (let i = 0; i < records.length; i++) {
        if (!insideOurs(records[i].target)) {
          statsMutations += 1;
          scheduleWork();
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    // Wake immediately when Instagram images finish decoding (naturalWidth becomes > 0)
    document.addEventListener('load', (e) => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && !insideOurs(t)) scheduleWork();
    }, true);
    // Calm safety heartbeat for edge cases (e.g. deferred image decode or route promotion)
    safetyTimer = setInterval(() => {
      if (document.hidden) return;
      if (shellMode === 'grid' && !paused) collect();
      else if (shellMode === 'page') syncShell();
    }, 2500);
  };

  const boot = () => {
    syncShell();
    startObserver();
    if (RE_IG_HOST.test(location.hostname)) sendScheme('gridview-acct://list');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.__gridview = {
    __ready: true,
    layout: setLayout,
    diagnose,
    toast,
    save,
    resize,
    setAccounts,
    openAccounts: openAcctPop,
    goHome: () => { closeSearchPop(); closeAcctPop(); rememberGrid(true); go('/'); },
    reload: () => {
      if (paused) return toast('Đang tạm dừng làm mới, bấm Tiếp tục trước khi tải lại');
      try { sessionStorage.removeItem(cacheKey()); } catch {}
      location.reload();
    },
    stats: () => ({ mode: shellMode, items: items.length, seen: seen.size, stories: stories.size, paused, runs: statsRuns, mutations: statsMutations }),
    toggle: () => {
      if (shellMode === 'grid') { rememberGrid(false); setShellMode('page'); }
      else { rememberGrid(true); setShellMode('grid'); }
    },
  };
})();
