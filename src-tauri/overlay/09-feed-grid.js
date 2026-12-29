{
  // Grid/List Engine, Ad & Suggestion Blocking, Feed Hygiene & Legacy DOM Collectors
  const LAYOUTS = ['square', 'brief', 'vertical', 'horizontal'];
  const LAYOUT_IDS = new Set(LAYOUTS);
  const MAX_AUTO_STALLS = 8;
  const MAX_CACHE_ITEMS = 120;
  const MAX_MEMORY_ITEMS = 320;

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
  const RE_SPONSORED_LABEL = /^(?:Sponsored|Được tài trợ)$/i;
  const RE_SUGGESTED_LABEL = /^(?:Suggested for you|Gợi ý cho bạn|Suggested Posts|Bài viết được gợi ý)$/i;
  const RE_SAFE_URL = /(https:\/\/[^\s<>"')\]}]+)/g;

  const ACTION_PATTERNS = {
    like: /\b(like|unlike)\b|thích|bỏ thích|yêu thích/i,
    comment: /\bcomment\b|bình luận|trả lời/i,
    share: /\bshare\b|chia sẻ|gửi/i,
    repost: /\brepost\b|đăng lại/i,
    save: /\b(save|saved|unsave|remove)\b|lưu|gỡ|bỏ lưu/i,
  };

  const GRID_CSS = `
body.rk-page-active,
body.rk-post-detail {
  padding-top: 76px !important;
}
body.rk-page-stories {
  padding-top: 0 !important;
}
body.rk-post-detail {
  background: var(--rk-bg, #0c0c0e) !important;
}
body.rk-post-detail main {
  margin-left: auto !important;
  margin-right: auto !important;
}
.rk-ig-hide,
.rk-ad-hidden {
  display: none !important;
}
.rk-layer {
  position: fixed;
  inset: 0;
  z-index: 2147483640;
  overflow: auto;
  padding-top: 78px;
  background: var(--rk-bg, #000);
  color: var(--rk-ink, #fff);
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  contain: layout style;
}
.rk-layer *, .rk-layer *::before, .rk-layer *::after {
  box-sizing: border-box;
}
.rk-context-wrap {
  max-width: 1600px;
  margin: 0 auto;
  padding: 4px 16px 8px;
}
.rk-context-wrap:empty {
  display: none;
}
.rk-context {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--rk-radius-card, 16px);
  background: var(--rk-surface, #121216);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
}
.rk-search-form {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 220px;
  max-width: 460px;
}
.rk-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--rk-radius-btn, 10px);
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
  color: var(--rk-muted, #8e95a2);
}
.rk-search-box:focus-within {
  border-color: var(--rk-accent, #F99131);
  color: var(--rk-ink, #fff);
}
.rk-search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font: inherit;
  color: var(--rk-ink, #fff);
}
.rk-profile-head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.rk-profile-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
  cursor: zoom-in;
}
.rk-profile-name {
  font-size: calc(15px * var(--rk-scale, 1));
  font-weight: 600;
  color: var(--rk-ink, #fff);
  white-space: nowrap;
}
.rk-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.rk-tab {
  appearance: none;
  height: 30px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--rk-radius-btn, 10px);
  background: transparent;
  color: var(--rk-muted, #8e95a2);
  font: inherit;
  font-size: calc(12px * var(--rk-scale, 1));
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.rk-tab:hover {
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  color: var(--rk-ink, #fff);
}
.rk-tab-active {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.2));
  color: var(--rk-accent, #F99131);
}
.rk-stories-wrap {
  max-width: 1600px;
  margin: 0 auto;
  padding: 4px 16px 12px;
}
.rk-stories-wrap:has(.rk-stories:empty) {
  display: none;
}
.rk-stories {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 12px 16px;
  border-radius: var(--rk-radius-card, 16px);
  background: var(--rk-surface, #121216);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
}
.rk-stories::-webkit-scrollbar {
  display: none;
}
.rk-stories:empty {
  display: none;
}
.rk-story {
  appearance: none;
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 82px;
  padding: 4px 2px;
  background: none;
  border: 0;
  border-radius: 12px;
  color: var(--rk-ink-2, #d1d5db);
  font: inherit;
  font-size: calc(12px * var(--rk-scale, 1));
  cursor: pointer;
}
.rk-story:hover {
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
}
.rk-story-ring {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  padding: 2px;
  background: var(--rk-ig-grad, linear-gradient(90deg, #8134af, #dd2a7b, #feda77));
  display: flex;
  align-items: center;
  justify-content: center;
}
.rk-story-ring img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  border: 2px solid var(--rk-surface, #121216);
}
.rk-story > span:last-child {
  max-width: 78px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rk-main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 4px 16px 32px;
}
.rk-main-square {
  padding: 0 16px 32px;
}
.rk-grid {
  display: grid;
  gap: 16px;
  align-items: stretch;
}
.rk-square {
  gap: 4px;
}
.rk-tile {
  position: relative;
  overflow: hidden;
  border-radius: var(--rk-radius-card, 16px);
  display: flex;
  flex-direction: column;
  background: var(--rk-surface, #121216);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
  cursor: zoom-in;
  contain: content;
  transition: border-color 150ms var(--rk-ease, ease);
}
.rk-tile:hover {
  border-color: var(--rk-accent, #F99131);
}
.rk-square .rk-tile {
  border-radius: 6px;
  border: 0;
}
.rk-media {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--rk-surface-raised, #16161a);
}
.rk-vertical .rk-media {
  aspect-ratio: 4 / 5;
}
.rk-media img, .rk-media video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.rk-badges {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
  pointer-events: none;
}
.rk-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(12, 14, 18, 0.62);
  color: #f3f5f8;
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.rk-tile-overlay-btns {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: flex;
  gap: 6px;
  opacity: 0;
  transform: translateY(2px);
  transition: opacity 150ms var(--rk-ease, ease), transform 150ms var(--rk-ease, ease);
}
.rk-media:hover .rk-tile-overlay-btns,
.rk-tile-overlay-btns:focus-within {
  opacity: 1;
  transform: translateY(0);
}
.rk-ov-btn {
  appearance: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 10px;
  background: rgba(12, 14, 18, 0.72);
  color: #f3f5f8;
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(14px);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.rk-ov-btn:hover {
  background: var(--rk-accent, #F99131);
  color: #0f0f12;
  border-color: transparent;
}
.rk-info {
  flex: 1;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  overflow-wrap: anywhere;
}
.rk-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 20px;
}
.rk-author {
  font-size: calc(13px * var(--rk-scale, 1));
  font-weight: 600;
  color: var(--rk-ink, #fff);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rk-time {
  font-size: calc(12px * var(--rk-scale, 1));
  color: var(--rk-muted, #8e95a2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex: none;
}
.rk-caption {
  margin: 0;
  font-size: calc(13px * var(--rk-scale, 1));
  line-height: 1.5;
  color: var(--rk-ink-2, #d1d5db);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
}
.rk-square .rk-info,
.rk-brief .rk-caption {
  display: none;
}
.rk-brief .rk-info {
  padding: 10px 12px;
  gap: 6px;
}
.rk-actions-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.1));
}
.rk-actions-left,
.rk-actions-right {
  display: flex;
  align-items: center;
  gap: 2px;
}
.rk-act {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--rk-muted, #8e95a2);
  height: 28px;
  min-width: 28px;
  padding: 0 6px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font: inherit;
  font-size: calc(12px * var(--rk-scale, 1));
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.rk-act:hover {
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.1));
  color: var(--rk-ink, #fff);
}
.rk-act-liked {
  color: var(--rk-danger, #ff6b7a);
}
.rk-act-liked svg {
  fill: var(--rk-danger, #ff6b7a);
  stroke: var(--rk-danger, #ff6b7a);
}
.rk-act-saved {
  color: var(--rk-accent, #F99131);
}
.rk-act-saved svg {
  fill: var(--rk-accent, #F99131);
  stroke: var(--rk-accent, #F99131);
}
.rk-horizontal {
  gap: 20px;
}
.rk-horizontal .rk-tile {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  max-width: 820px;
  width: 100%;
  margin: 0 auto;
}
.rk-horizontal .rk-media {
  width: 100%;
  height: 100%;
  aspect-ratio: 4 / 3;
}
.rk-horizontal .rk-info {
  padding: 20px 24px;
  border-left: 1px solid var(--rk-line, rgba(255, 255, 255, 0.1));
}
.rk-horizontal .rk-caption {
  -webkit-line-clamp: 12;
  line-height: 1.6;
}
.rk-more {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 20px auto 8px;
  height: 36px;
  padding: 0 20px;
  border-radius: 12px;
  background: var(--rk-glass, rgba(24, 26, 34, 0.78));
  color: var(--rk-ink-2, #d1d5db);
  backdrop-filter: var(--rk-blur, blur(20px));
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}
.rk-more:hover {
  color: var(--rk-ink, #fff);
  border-color: var(--rk-accent, #F99131);
}
.rk-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 64px 24px;
  text-align: center;
  color: var(--rk-muted, #8e95a2);
}
.rk-empty-state strong {
  font-size: calc(14px * var(--rk-scale, 1));
  color: var(--rk-ink-2, #d1d5db);
}
.rk-safe-link {
  color: var(--rk-accent, #F99131);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.rk-group-warn {
  margin: 8px 12px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1px solid var(--rk-danger, #ff6b7a);
  background: rgba(255, 107, 122, 0.14);
  color: var(--rk-ink, #fff);
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(12.5px * var(--rk-scale, 1));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.rk-diag-modal {
  position: fixed;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  min-width: 320px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 18px;
  border-radius: var(--rk-radius-popover, 22px);
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  color: var(--rk-ink, #fff);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.6));
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
}
.rk-diag-modal pre {
  margin: 0 0 14px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.1));
  font-family: var(--rk-font-mono, ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.55;
  user-select: text;
  white-space: pre-wrap;
}
.rk-diag-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 780px) {
  .rk-horizontal .rk-tile {
    grid-template-columns: 1fr;
  }
  .rk-horizontal .rk-info {
    border-left: 0;
    border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.1));
  }
}
`.trim();

  const seen = new Set();
  const seenPosts = new Set();
  const stories = new Map();
  const items = [];

  let gridLayer = null;
  let grid = null;
  let tray = null;
  let contextBar = null;
  let moreBtn = null;
  let gridPath = '';
  let savedScrollTop = 0;
  let currentFeedFilter = 'following';
  let lastDefaultFeed = null;
  let layoutMode = 'square';
  let tileSize = 260;
  let paused = false;
  try { paused = sessionStorage.getItem('gridview-paused') === '1'; } catch {}

  let collectRaf = 0;
  let collectTimer = 0;
  let safetyTimer = 0;
  let saveTimer = 0;
  let observer = null;
  let lastLoadAt = 0;
  let lastCountAtLoad = 0;
  let stallCount = 0;
  let loadingMore = false;
  let statsRuns = 0;
  let statsMutations = 0;
  let seekingArticle = false;
  let lastLikeError = '';
  const approvedLikeBypass = new WeakSet();
  const approvedGroupBypass = new WeakSet();

  const tr = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const feedCfg = () => settingsSync.get()?.profile?.feed || {};
  const stealthCfg = () => settingsSync.get()?.profile?.stealth || {};

  const sourceOf = (m) => {
    if (!m) return null;
    const u = m.currentSrc || m.src || '';
    return u.startsWith('https://') ? u : null;
  };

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

  const cacheKey = () => 'rocket-grid-cache:' + location.pathname;

  const anchorizeText = (parent, text) => {
    if (!text) return parent;
    const str = String(text);
    const strip = stealthCfg().stripLinkTracking !== false;
    let lastIndex = 0;
    RE_SAFE_URL.lastIndex = 0;
    let match;
    while ((match = RE_SAFE_URL.exec(str)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(str.slice(lastIndex, match.index)));
      }
      const rawUrl = match[1];
      const href = strip ? stripTracking(rawUrl) : rawUrl;
      const a = el('a', {
        href,
        className: 'rk-safe-link',
        target: '_blank',
        rel: 'noopener noreferrer',
        onclick: (e) => e.stopPropagation(),
      }, rawUrl);
      parent.appendChild(a);
      lastIndex = match.index + rawUrl.length;
    }
    if (lastIndex < str.length) {
      parent.appendChild(document.createTextNode(str.slice(lastIndex)));
    }
    return parent;
  };

  const myName = () => {
    const links = document.querySelectorAll('a[href]');
    let fallback = null;
    for (let i = 0; i < links.length; i += 1) {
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
    if (fallback) {
      try { localStorage.setItem('gridview-me', fallback); } catch {}
      return fallback;
    }
    try { return localStorage.getItem('gridview-me'); } catch { return null; }
  };

  const isBlockedArticle = (article, code) => {
    const cfg = feedCfg();
    if (!cfg.hideAds && !cfg.hideSuggestions) return false;
    const blockedIds = window.__RocketBlockedAdIds;
    if (cfg.hideAds && blockedIds && typeof blockedIds.has === 'function') {
      if (code && blockedIds.has(String(code))) return true;
      if (article?.dataset?.rkMediaId && blockedIds.has(String(article.dataset.rkMediaId))) return true;
    }
    if (!article) return false;
    const nodes = article.querySelectorAll('span,div,a');
    const limit = Math.min(nodes.length, 48);
    for (let i = 0; i < limit; i += 1) {
      const n = nodes[i];
      if (n.children.length > 0) continue;
      const text = (n.textContent || '').trim();
      if (!text || text.length > 36) continue;
      if (cfg.hideAds && RE_SPONSORED_LABEL.test(text)) return true;
      if (cfg.hideSuggestions && RE_SUGGESTED_LABEL.test(text)) return true;
    }
    return false;
  };

  const saveSnapshot = () => {
    if (RocketCore.getShellMode() !== 'grid' || !gridLayer || !items.length) return;
    try {
      savedScrollTop = gridLayer.scrollTop;
      const cap = Math.min(items.length, MAX_CACHE_ITEMS);
      const out = new Array(cap);
      for (let i = 0; i < cap; i += 1) {
        const it = items[i];
        out[i] = {
          url: it.url,
          link: it.link,
          code: it.code,
          info: it.info,
          isVideo: it.isVideo,
          videoUrl: it.videoUrl,
          isCarousel: it.isCarousel,
          liked: it.liked,
          saved: it.saved,
          hasRepost: it.hasRepost,
          likes: it.likes,
          comments: it.comments,
          reposts: it.reposts,
          shares: it.shares,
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

  const go = (path) => {
    if (!path) return;
    RocketCore.modules.topbar?.closePopovers?.();
    saveSnapshot();
    location.assign(path);
  };

  const goMine = (suffix) => {
    const name = myName();
    if (name) {
      try { sessionStorage.setItem('gridview-off', ''); } catch {}
      go(`/${name}/${suffix}`);
      return;
    }
    RocketCore.setShellMode('page');
    toast('Could not detect account username yet; open Profile from Instagram navigation', 'info');
  };

  const openMessages = () => {
    if (ipc.hasTauri()) {
      ipc.invoke('open_dm_drawer', { accountId: ACCOUNT_ID })
        .catch(() => go('/direct/inbox/'));
      return;
    }
    go('/direct/inbox/');
  };

  const findCreateControl = () => document.querySelector(RE_CREATE_LABEL)?.closest('a,button,[role="button"],[role="link"]') || null;

  const createPost = () => {
    const c = findCreateControl();
    RocketCore.setShellMode('page');
    if (!c) {
      toast('Could not locate Create button; use Instagram navigation', 'info');
      return;
    }
    setTimeout(() => c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })), 80);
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
    for (let i = 0; i < sections.length; i += 1) {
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
      for (let i = 0; i < 6 && row && row !== article; i += 1) {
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
    if (!pat) return null;
    for (let i = 0; i < controls.length; i += 1) {
      if (pat.test(labelOfControl(controls[i]))) return controls[i];
    }
    const allBtns = article.querySelectorAll('button,[role="button"],a[role="button"]');
    for (let i = 0; i < allBtns.length; i += 1) {
      const b = allBtns[i];
      if (isMainActionButton(b) && pat.test(labelOfControl(b))) return b;
    }
    const svgs = article.querySelectorAll('svg');
    for (let i = 0; i < svgs.length; i += 1) {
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
    for (let i = 0; i < btns.length; i += 1) if (hasIcon(btns[i])) n += 1;
    return n;
  };

  const countFromBtn = (btn) => {
    if (!btn) return '';
    const pool = [btn.textContent];
    const next = btn.nextElementSibling;
    if (next && !hasIcon(next)) pool.push(next.textContent);
    let cur = btn.parentElement;
    for (let d = 0; d < 2 && cur; d += 1) {
      if (cur.tagName === 'SECTION' || cur.tagName === 'ARTICLE') break;
      if (iconButtonCount(cur) <= 1) {
        const kids = cur.children;
        for (let i = 0; i < Math.min(kids.length, 4); i += 1) {
          if (kids[i] !== btn && !hasIcon(kids[i])) pool.push(kids[i].textContent);
        }
        const cNext = cur.nextElementSibling;
        if (cNext && !hasIcon(cNext)) pool.push(cNext.textContent);
      }
      cur = cur.parentElement;
    }
    pool.push(labelOfControl(btn));
    for (let i = 0; i < pool.length; i += 1) {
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
    for (let i = 0; i < cands.length; i += 1) {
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
    for (let i = 0; i < allBtns.length; i += 1) {
      if (isMainActionButton(allBtns[i]) && ACTION_PATTERNS.repost.test(labelOfControl(allBtns[i]))) {
        repostBtn = allBtns[i];
        break;
      }
    }
    const liked = RE_UNLIKED_CHECK.test(labelOfControl(likeBtn))
      || !!likeBtn?.querySelector('svg[fill="#ff3040"],svg[fill="rgb(255, 48, 64)"]');
    const saved = RE_SAVED_CHECK.test(labelOfControl(saveBtn));
    const likes = readLikesFromArticle(article, likeBtn);
    const comments = countFromBtn(commentBtn)
      || (RE_ANY_NUM.exec(article.querySelector('a[href*="/comments/"]')?.textContent || '')?.[0] || '');
    return {
      liked,
      saved,
      hasRepost: !!repostBtn,
      likes: likes.trim(),
      comments: comments.trim(),
      reposts: countFromBtn(repostBtn).trim(),
      shares: countFromBtn(shareBtn).trim(),
    };
  };

  const readComments = (article, postAuthor, postCaption) => {
    if (!article) return [];
    const out = [];
    const dedup = new Set();
    const listItems = article.querySelectorAll('ul li');
    for (let i = 0; i < listItems.length && out.length < 12; i += 1) {
      const li = listItems[i];
      const links = li.querySelectorAll('a[href]');
      let author = '';
      for (let j = 0; j < links.length; j += 1) {
        const u = userFrom(links[j]);
        if (u && !RESERVED.has(u.toLowerCase())) { author = u; break; }
      }
      let best = '';
      const spans = li.querySelectorAll('span[dir="auto"],span');
      for (let j = 0; j < spans.length; j += 1) {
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

  const details = (article) => {
    if (!article) return {};
    const anchors = article.querySelectorAll('header a[href], a[href]');
    let author = '';
    for (let i = 0; i < anchors.length; i += 1) {
      const u = userFrom(anchors[i]);
      if (u && !RESERVED.has(u.toLowerCase())) { author = u; break; }
    }
    let caption = article.querySelector('h1')?.textContent?.trim() || '';
    if (!caption) {
      const spans = article.querySelectorAll('span[dir="auto"]');
      for (let i = 0; i < spans.length; i += 1) {
        const t = spans[i].textContent.trim();
        if (t.length > 20 && t !== author && t.length > caption.length) caption = t;
      }
    }
    const times = article.querySelectorAll('time');
    let timeEl = null;
    for (let i = 0; i < times.length; i += 1) {
      if (!times[i].closest('ul')) { timeEl = times[i]; break; }
    }
    if (!timeEl) timeEl = times[0] || null;
    const datetime = timeEl?.getAttribute('datetime') || '';
    const lang = settingsSync.getLang();
    const fmt = feedCfg().dateFormat || 'relative';
    const formatted = datetime ? formatDate(datetime, fmt, lang) : '';
    return {
      author,
      datetime,
      time: formatted || timeEl?.textContent.trim() || '',
      caption,
    };
  };

  const formatItemTime = (info) => {
    if (!info) return '';
    if (info.datetime) {
      const fmt = feedCfg().dateFormat || 'relative';
      const out = formatDate(info.datetime, fmt, settingsSync.getLang());
      if (out) return out;
    }
    return info.time || '';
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

  const appendStoryNode = (name, url) => {
    if (!tray || stories.has(name) || !url) return;
    stories.set(name, url);
    const img = el('img', { src: url, alt: name, loading: 'lazy', decoding: 'async' });
    const ring = el('span', { className: 'rk-story-ring' }, img);
    const node = el('button', {
      type: 'button',
      className: 'rk-story',
      title: `Story: @${name}`,
      'aria-label': `Story: @${name}`,
      onclick: () => go(`/stories/${encodeURIComponent(name)}/`),
    }, ring, el('span', '', name));
    tray.appendChild(node);
  };

  const collectStories = () => {
    if (!tray || location.pathname !== '/') return;
    const cands = document.querySelectorAll('main [role="button"],main button,main [role="menuitem"],main ul li a[href*="/stories/"],[role="menu"] [role="button"]');
    for (let i = 0; i < cands.length; i += 1) {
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
        for (let j = 0; j < subs.length; j += 1) {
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
    for (let i = 0; i < raw.length; i += 1) {
      const img = raw[i];
      if (insideOurs(img) || img.naturalWidth < 300 || !sourceOf(img)) continue;
      if (img.closest('[aria-hidden="true"]') || RE_AVATAR_ALT.test(img.alt || '') || (img.closest('header') && img.closest('article'))) continue;
      const r = img.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.width < 120 || r.height < 120)) continue;
      out.push(img);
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
    if (!item) return null;
    if (item.article) {
      if (item.article.isConnected) return item.article;
      item.article = null;
    }
    if (!item.code) return null;
    const links = document.querySelectorAll(`a[href*="/${item.code}"]`);
    for (let i = 0; i < links.length; i += 1) {
      if (insideOurs(links[i])) continue;
      if (!hasShortcodeBoundary(links[i].getAttribute('href') || '', item.code)) continue;
      const art = links[i].closest('article');
      if (art) {
        item.article = art;
        return art;
      }
    }
    return null;
  };

  const dispatchRealClick = (node) => {
    const target = node?.closest?.('button,[role="button"],a[role="button"]') || node;
    if (!target) return;
    approvedLikeBypass.add(target);
    const opts = { bubbles: true, cancelable: true, view: window };
    try {
      if (typeof PointerEvent === 'function') target.dispatchEvent(new PointerEvent('pointerdown', opts));
      target.dispatchEvent(new MouseEvent('mousedown', opts));
      if (typeof PointerEvent === 'function') target.dispatchEvent(new PointerEvent('pointerup', opts));
      target.dispatchEvent(new MouseEvent('mouseup', opts));
      target.click();
    } catch {} finally {
      setTimeout(() => { approvedLikeBypass.delete(target); }, 0);
    }
  };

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

  const isActionHidden = (kind) => {
    const arr = feedCfg().hiddenActions;
    return Array.isArray(arr) && arr.includes(kind);
  };

  const syncTileState = (item) => {
    if (item.tileLikeBtn) {
      item.tileLikeBtn.style.display = isActionHidden('like') ? 'none' : '';
      item.tileLikeBtn.classList.toggle('rk-act-liked', !!item.liked);
      setBtnLabel(item.tileLikeBtn, item.likes || '');
    }
    if (item.tileCommentBtn) {
      item.tileCommentBtn.style.display = isActionHidden('comment') ? 'none' : '';
      setBtnLabel(item.tileCommentBtn, item.comments || '');
    }
    if (item.tileShareBtn) {
      item.tileShareBtn.style.display = isActionHidden('share') ? 'none' : '';
      setBtnLabel(item.tileShareBtn, item.shares || '');
    }
    if (item.tileRepostBtn) {
      item.tileRepostBtn.style.display = isActionHidden('repost') ? 'none' : '';
      setBtnLabel(item.tileRepostBtn, item.reposts || '');
    } else if (item.hasRepost && item.tileLeftActs && !isActionHidden('repost')) {
      const repostBtn = makeActBtn('repost', item.reposts || '', 'Repost', () => triggerPostAction(item, 'repost', repostBtn));
      item.tileRepostBtn = repostBtn;
      item.tileLeftActs.appendChild(repostBtn);
    }
    if (item.tileSaveBtn) {
      item.tileSaveBtn.style.display = isActionHidden('save') ? 'none' : '';
      item.tileSaveBtn.classList.toggle('rk-act-saved', !!item.saved);
    }
    if (item.tileTimeEl) {
      item.tileTimeEl.textContent = formatItemTime(item.info);
    }
  };

  const syncAllTiles = () => {
    for (let i = 0; i < items.length; i += 1) syncTileState(items[i]);
  };

  const copyPostLink = (link) => {
    if (!link) {
      toast('Post URL unavailable', 'error');
      return;
    }
    const cleaned = stealthCfg().stripLinkTracking !== false ? stripTracking(link) : link;
    copyText(cleaned).then((ok) => {
      if (ok) toast(tr(cleaned !== link ? 'toast.link_cleaned' : 'toast.copied', 'Copied to clipboard'), 'success');
    });
  };

  const submitInlineComment = (item, text, onDone) => {
    ensureArticle(item, (art, restore, reason) => {
      const ta = art?.querySelector('textarea');
      if (!ta) { restore?.(); onDone?.(false, reason || 'missing'); return; }
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(ta, text);
      else ta.value = text;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      const form = ta.closest('form');
      if (!form) { restore?.(); onDone?.(false, 'missing'); return; }
      setTimeout(() => {
        const btns = form.querySelectorAll('button,[role="button"]');
        let postBtn = null;
        for (let i = 0; i < btns.length; i += 1) {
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

  const executePostAction = (item, kind, btnNode) => {
    if (item._acting) return;
    item._acting = true;
    ensureArticle(item, (art, restore, reason) => {
      try {
        if (!art) {
          lastLikeError = `${kind}:${reason || 'missing'}`;
          if (kind === 'repost') {
            const menus = RocketCore.modules.menus;
            menus?.enqueueMedia?.([{
              url: item.videoUrl || item.url,
              candidates: menus?.getMediaCandidates?.(item.code) || [],
              author: item.info?.author || null,
              mediaId: item.code || null,
              index: 0,
              mediaType: item.isVideo ? 'video' : 'image',
            }]);
            if (item.info?.caption) copyText(item.info.caption);
            toast(tr('toast.repost_fallback_done', 'Media saved and caption copied for repost'), 'success');
            return;
          }
          toast(
            reason === 'busy'
              ? 'Processing previous action; try again shortly'
              : 'Open the post detail page to interact with this virtualized item',
            'info',
          );
          return;
        }
        const ctrl = findActionBtn(art, kind);
        if (!ctrl) {
          lastLikeError = `${kind}:no-btn`;
          restore?.();
          if (kind === 'repost') {
            const menus = RocketCore.modules.menus;
            menus?.enqueueMedia?.([{
              url: item.videoUrl || item.url,
              candidates: menus?.getMediaCandidates?.(item.code) || [],
              author: item.info?.author || null,
              mediaId: item.code || null,
              index: 0,
              mediaType: item.isVideo ? 'video' : 'image',
            }]);
            if (item.info?.caption) copyText(item.info.caption);
            toast(tr('toast.repost_fallback_done', 'Media saved and caption copied for repost'), 'success');
            return;
          }
          toast('Could not find action button on original post', 'error');
          return;
        }
        lastLikeError = '';
        dispatchRealClick(ctrl);
        if (restore) setTimeout(restore, 160);
        if (kind === 'like') {
          item.liked = !item.liked;
          item.likes = bumpCount(item.likes, item.liked ? 1 : -1);
          [btnNode, item.tileLikeBtn].forEach((b) => {
            if (!b) return;
            b.classList.toggle('rk-act-liked', item.liked);
            setBtnLabel(b, item.likes || '');
          });
          scheduleSave();
        } else if (kind === 'save') {
          item.saved = !item.saved;
          [btnNode, item.tileSaveBtn].forEach((b) => {
            if (!b) return;
            b.classList.toggle('rk-act-saved', item.saved);
          });
          scheduleSave();
        } else if (kind === 'repost') {
          item.reposts = bumpCount(item.reposts, 1);
          setBtnLabel(btnNode, item.reposts || '');
          if (btnNode !== item.tileRepostBtn) setBtnLabel(item.tileRepostBtn, item.reposts || '');
          scheduleSave();
          toast(tr('menu.repost', 'Repost'), 'success');
        }
      } finally {
        item._acting = false;
      }
    });
  };

  const triggerPostAction = (item, kind, btnNode) => {
    const idx = items.indexOf(item);
    if (kind === 'comment') {
      if (idx >= 0) RocketCore.modules.viewer?.show?.(idx, true);
      return;
    }
    if (kind === 'share') {
      copyPostLink(item.link);
      return;
    }
    if (kind === 'like' && !item.liked && feedCfg().likeConfirm) {
      RocketCore.modules.menus?.confirmDialog?.({
        title: tr('toast.like_confirm', 'Double-check before liking this post'),
        message: item.info?.author ? `@${item.info.author}` : '',
        confirmLabel: tr('toast.confirm', 'Confirm'),
        onConfirm: () => executePostAction(item, kind, btnNode),
      });
      return;
    }
    executePostAction(item, kind, btnNode);
  };

  const makeActBtn = (iconName, label, title, onclick, cls = '') => {
    const b = el('button', {
      type: 'button',
      className: `rk-act ${cls}`.trim(),
      title,
      'aria-label': title,
      onclick: (e) => {
        e.stopPropagation();
        onclick();
      },
    }, icon(iconName, 15));
    if (label) b.appendChild(el('span', '', label));
    return b;
  };

  const addTile = (item) => {
    if (items.length >= MAX_MEMORY_ITEMS || !grid) return;
    const index = items.push(item) - 1;
    grid.querySelector('.rk-empty-state')?.remove();

    const media = el('div', { className: 'rk-media' });
    const img = el('img', {
      src: item.url,
      loading: 'lazy',
      decoding: 'async',
      alt: item.info?.author ? `Photo by ${item.info.author}` : '',
    });
    media.appendChild(img);

    if (item.isCarousel || item.isVideo) {
      const badge = el('span', { className: 'rk-badge' }, icon(item.isVideo ? 'video' : 'carousel', 12, 1.8));
      media.appendChild(el('div', { className: 'rk-badges' }, badge));
    }

    const menuBtn = el('button', {
      type: 'button',
      className: 'rk-ov-btn',
      title: 'Rocket actions',
      'aria-label': 'Rocket actions',
      'aria-haspopup': 'menu',
      onclick: (e) => {
        e.stopPropagation();
        RocketCore.modules.menus?.openPostMenu?.(menuBtn, item, { inViewer: false });
      },
    }, icon('rocket', 15));
    const dlBtn = el('button', {
      type: 'button',
      className: 'rk-ov-btn',
      title: `${tr('menu.save', 'Save')} (${formatShortcut('{mod}S')})`,
      'aria-label': tr('menu.save', 'Save'),
      onclick: (e) => {
        e.stopPropagation();
        const menus = RocketCore.modules.menus;
        menus?.enqueueMedia?.([{
          url: item.videoUrl || item.url,
          candidates: menus?.getMediaCandidates?.(item.code) || [],
          author: item.info?.author || null,
          mediaId: item.code || null,
          index: 0,
          mediaType: item.isVideo ? 'video' : 'image',
        }]);
      },
    }, icon('download', 15));
    media.appendChild(el('div', { className: 'rk-tile-overlay-btns' }, menuBtn, dlBtn));

    const info = el('div', { className: 'rk-info' });
    const top = el('div', { className: 'rk-info-top' });
    const meta = el('div', { className: 'rk-meta' });
    if (item.info?.author) meta.appendChild(el('span', { className: 'rk-author' }, item.info.author));
    const timeEl = el('span', { className: 'rk-time' }, formatItemTime(item.info));
    item.tileTimeEl = timeEl;
    meta.appendChild(timeEl);
    top.appendChild(meta);

    if (item.info?.caption) {
      const cap = el('p', { className: 'rk-caption' });
      anchorizeText(cap, item.info.caption);
      top.appendChild(cap);
    }
    info.appendChild(top);

    const leftActs = el('div', { className: 'rk-actions-left' });
    const rightActs = el('div', { className: 'rk-actions-right' });

    const likeBtn = makeActBtn('notifications', item.likes || '', 'Like', () => triggerPostAction(item, 'like', likeBtn), item.liked ? 'rk-act-liked' : '');
    const commentBtn = makeActBtn('messages', item.comments || '', 'Comment', () => triggerPostAction(item, 'comment', commentBtn));
    const shareBtn = makeActBtn('share', item.shares || '', 'Share', () => triggerPostAction(item, 'share', shareBtn));
    leftActs.append(likeBtn, commentBtn, shareBtn);
    if (item.hasRepost) {
      const repostBtn = makeActBtn('repost', item.reposts || '', 'Repost', () => triggerPostAction(item, 'repost', repostBtn));
      item.tileRepostBtn = repostBtn;
      leftActs.appendChild(repostBtn);
    }

    const saveBtn = makeActBtn('saved', '', 'Save post', () => triggerPostAction(item, 'save', saveBtn), item.saved ? 'rk-act-saved' : '');
    const moreAct = makeActBtn('rocket', '', 'Actions', () => RocketCore.modules.menus?.openPostMenu?.(moreAct, item, { inViewer: false }));
    rightActs.append(saveBtn, moreAct);

    item.tileLeftActs = leftActs;
    item.tileLikeBtn = likeBtn;
    item.tileCommentBtn = commentBtn;
    item.tileShareBtn = shareBtn;
    item.tileSaveBtn = saveBtn;
    syncTileState(item);

    info.appendChild(el('div', { className: 'rk-actions-row' }, leftActs, rightActs));

    const tile = el('div', {
      className: 'rk-tile',
      role: 'article',
      onclick: () => RocketCore.modules.viewer?.show?.(index, false),
    }, media, info);

    grid.appendChild(tile);
    RocketCore.modules.topbar?.updateCount?.(items.length);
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
        addTile(Object.assign({}, entry, { article: null }));
      }
      if (gridLayer && data.scrollTop > 0) {
        requestAnimationFrame(() => { if (gridLayer) gridLayer.scrollTop = data.scrollTop; });
      }
      return items.length > 0;
    } catch {
      return false;
    }
  };

  // --- Feed Hygiene on Native IG DOM ---
  const applyNativeHygiene = () => {
    if (RocketCore.isAuthPage()) return;
    const cfg = feedCfg();
    const isHome = location.pathname === '/';

    // 1. Ad & Suggestion blocking
    const articles = document.querySelectorAll('article');
    for (let i = 0; i < articles.length; i += 1) {
      const art = articles[i];
      if (insideOurs(art)) continue;
      const link = art.querySelector('a[href*="/p/"],a[href*="/reel/"]');
      const code = shortcodeFrom(link?.getAttribute('href'));
      const blocked = isBlockedArticle(art, code);
      art.classList.toggle('rk-ad-hidden', blocked);
      if (blocked) continue;

      // 2. Hide individual action buttons
      for (const kind of ['like', 'comment', 'repost', 'share', 'save']) {
        const btn = findActionBtn(art, kind);
        if (!btn) continue;
        const hide = isActionHidden(kind);
        if (hide) {
          btn.style.display = 'none';
          btn.dataset.rkHiddenAction = kind;
        } else if (btn.dataset.rkHiddenAction) {
          btn.style.display = '';
          delete btn.dataset.rkHiddenAction;
        }
      }

      // 3. Disable video autoplay in Home feed
      if (isHome) {
        const vids = art.querySelectorAll('video');
        for (let j = 0; j < vids.length; j += 1) {
          const v = vids[j];
          if (cfg.disableAutoplay) {
            if (!v.dataset.rkNoAutoplay) {
              v.dataset.rkNoAutoplay = '1';
              v.autoplay = false;
              v.addEventListener('click', () => { v.dataset.rkUserPlay = '1'; }, { capture: true });
              v.addEventListener('play', () => {
                if (feedCfg().disableAutoplay && !v.dataset.rkUserPlay) {
                  try { v.pause(); } catch {}
                }
              });
            }
            if (!v.dataset.rkUserPlay && !v.paused) {
              try { v.pause(); } catch {}
            }
          }
        }
      }

      // 4. Custom date formats in native feed
      const times = art.querySelectorAll('time[datetime]');
      for (let j = 0; j < times.length; j += 1) {
        const t = times[j];
        if (t.closest('ul')) continue;
        const iso = t.getAttribute('datetime');
        if (!iso) continue;
        if (!t.dataset.rkOrigTime) t.dataset.rkOrigTime = t.textContent || '';
        if (cfg.dateFormat && cfg.dateFormat !== 'relative') {
          const formatted = formatDate(iso, cfg.dateFormat, settingsSync.getLang());
          if (formatted && t.textContent !== formatted) t.textContent = formatted;
        } else if (t.dataset.rkOrigTime && t.textContent !== t.dataset.rkOrigTime) {
          t.textContent = t.dataset.rkOrigTime;
        }
      }
    }

    // 5. Prevent accidental group creation inside Share dialog
    if (cfg.preventGroupShare) {
      const dialogs = document.querySelectorAll('[role="dialog"]');
      for (let i = 0; i < dialogs.length; i += 1) {
        const dlg = dialogs[i];
        if (insideOurs(dlg)) continue;
        const checked = dlg.querySelectorAll('input[type="checkbox"]:checked, [role="checkbox"][aria-checked="true"], [aria-checked="true"]');
        let count = 0;
        for (let j = 0; j < checked.length; j += 1) {
          if (!insideOurs(checked[j])) count += 1;
        }
        let warn = dlg.querySelector('.rk-group-warn');
        if (count > 1) {
          if (!warn) {
            warn = el('div', { className: 'rk-group-warn', 'data-rk-ui': 'group-warn' },
              el('span', '', tr('toast.group_share_confirm', 'Confirm sharing to this group?')),
              el('span', '', `${count}`),
            );
            dlg.appendChild(warn);
          } else {
            const cEl = warn.lastElementChild;
            if (cEl) cEl.textContent = String(count);
          }
        } else if (warn) {
          warn.remove();
        }
      }
    }
  };

  // Capture-phase like confirmation & accidental group-share guards for native IG UI
  addEventListener('click', (e) => {
    if (RocketCore.isAuthPage() || insideOurs(e.target)) return;
    const ctrl = e.target?.closest?.('button,[role="button"],a[role="button"]');
    if (!ctrl) return;

    const cfg = feedCfg();

    // 1. Like confirmation
    if (cfg.likeConfirm && !approvedLikeBypass.has(ctrl)) {
      const art = ctrl.closest('article');
      if (art) {
        const lbl = labelOfControl(ctrl);
        if (ACTION_PATTERNS.like.test(lbl) && !RE_UNLIKED_CHECK.test(lbl)) {
          e.preventDefault();
          e.stopPropagation();
          RocketCore.modules.menus?.confirmDialog?.({
            title: tr('toast.like_confirm', 'Double-check before liking this post'),
            confirmLabel: tr('toast.confirm', 'Confirm'),
            onConfirm: () => dispatchRealClick(ctrl),
          });
          return;
        }
      }
    }

    // 2. Accidental group creation/share gate
    if (cfg.preventGroupShare && !approvedGroupBypass.has(ctrl)) {
      const dlg = ctrl.closest('[role="dialog"]');
      if (dlg && !insideOurs(dlg)) {
        const checked = dlg.querySelectorAll('input[type="checkbox"]:checked, [role="checkbox"][aria-checked="true"], [aria-checked="true"]');
        let count = 0;
        for (let i = 0; i < checked.length; i += 1) {
          if (!insideOurs(checked[i])) count += 1;
        }
        const text = (ctrl.textContent || '').trim();
        if (count > 1 && /^(Send|Gửi|Create group|Tạo nhóm)$/i.test(text)) {
          e.preventDefault();
          e.stopPropagation();
          RocketCore.modules.menus?.confirmDialog?.({
            title: tr('toast.group_share_confirm', 'Confirm sharing to this group?'),
            message: `${count} recipients selected.`,
            confirmLabel: tr('toast.confirm', 'Confirm'),
            onConfirm: () => {
              approvedGroupBypass.add(ctrl);
              try { ctrl.click(); } finally { setTimeout(() => { approvedGroupBypass.delete(ctrl); }, 0); }
            },
          });
        }
      }
    }
  }, true);

  // --- Auto-load & Coalesced Collection ---
  const setMoreLabel = (busy) => {
    loadingMore = busy;
    if (!moreBtn) return;
    moreBtn.textContent = paused ? 'Paused' : (busy ? 'Loading…' : tr('feed.load_more', 'Load more'));
    moreBtn.setAttribute('aria-busy', String(busy));
  };

  const needsMoreContent = () => {
    if (!gridLayer || RocketCore.getShellMode() !== 'grid') return false;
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
    for (let i = 0; i < mains.length; i += 1) {
      if (!insideOurs(mains[i]) && mains[i].scrollHeight > mains[i].clientHeight + 40) {
        mains[i].scrollTop = mains[i].scrollHeight;
      }
    }
  };

  const loadMore = (manual = false) => {
    if (RocketCore.getShellMode() !== 'grid' || !gridLayer || seekingArticle || (paused && !manual)) return;
    const now = Date.now();
    const waitMs = stallCount > 0 ? 1200 : 850;
    if (manual) stallCount = 0;
    else if (now - lastLoadAt < waitMs || stallCount >= MAX_AUTO_STALLS) return;
    if (!manual && lastLoadAt > 0 && items.length === lastCountAtLoad) stallCount += 1;
    else stallCount = 0;
    lastLoadAt = now;
    lastCountAtLoad = items.length;
    setMoreLabel(true);
    scrollFeed(stallCount > 0);
  };

  const relinkArticles = () => {
    let anyChanged = false;
    for (let i = 0; i < items.length; i += 1) {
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
    if (RocketCore.getShellMode() !== 'grid' || !gridLayer || document.hidden || seekingArticle) return;
    statsRuns += 1;
    if (paused && items.length > 0) { relinkArticles(); return; }
    const before = items.length;
    collectStories();
    const imgs = postImages();
    const scroller = document.scrollingElement || document.documentElement;
    for (let i = 0; i < imgs.length; i += 1) {
      const img = imgs[i];
      const url = sourceOf(img);
      const key = canonicalMediaKey(url);
      if (seen.has(key)) continue;
      const article = img.closest('article');
      const anchor = img.closest('a[href*="/p/"],a[href*="/reel/"]') || article?.querySelector('a[href*="/p/"],a[href*="/reel/"]');
      const link = anchor?.href;
      const code = shortcodeFrom(link);
      if (isBlockedArticle(article, code)) continue;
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
      addTile(Object.assign({
        url,
        link,
        code,
        article,
        info: details(article),
        feedScrollY,
        isVideo: !!videoEl || (link || '').includes('/reel/'),
        videoUrl: sourceOf(videoEl),
        isCarousel: !!article?.querySelector(RE_CAROUSEL),
      }, st));
    }
    if (items.length > before) {
      stallCount = 0;
      lastCountAtLoad = items.length;
      scheduleSave();
      if (!needsMoreContent()) setMoreLabel(false);
    } else if (loadingMore && stallCount >= MAX_AUTO_STALLS) {
      setMoreLabel(false);
    }
    if (needsMoreContent()) loadMore(false);
  };

  const renderContextBar = () => {
    if (!contextBar) return;
    contextBar.replaceChildren();
    const p = location.pathname;
    const prof = RocketCore.profilePathMatch(p);
    if (p.startsWith('/explore')) {
      const inp = el('input', {
        className: 'rk-search-input',
        type: 'search',
        placeholder: '@username / #hashtag',
        'aria-label': 'Search',
      });
      const tagMatch = p.match(/^\/explore\/tags\/([^/]+)/);
      if (tagMatch) inp.value = '#' + decodeURIComponent(tagMatch[1]);
      const form = el('form', {
        className: 'rk-search-form',
        onsubmit: (e) => {
          e.preventDefault();
          const q = inp.value.trim();
          if (!q) return;
          if (q.startsWith('#')) go(`/explore/tags/${encodeURIComponent(q.slice(1).trim())}/`);
          else go(`/${encodeURIComponent(q.replace(/^@/, ''))}/`);
        },
      }, el('div', { className: 'rk-search-box' }, icon('explore', 15), inp));
      form.appendChild(el('button', { type: 'submit', className: 'rk-tab rk-tab-active' }, 'Go'));
      const box = el('div', { className: 'rk-context' }, form);
      if (tagMatch) box.appendChild(el('span', { className: 'rk-time' }, `#${decodeURIComponent(tagMatch[1])}`));
      contextBar.appendChild(box);
      return;
    }
    if (prof) {
      const head = el('div', { className: 'rk-profile-head' });
      const igAv = [...document.querySelectorAll('main header img')].find((i) => !insideOurs(i) && sourceOf(i));
      const avUrl = igAv ? sourceOf(igAv) : '';
      if (avUrl) {
        head.appendChild(el('img', {
          className: 'rk-profile-avatar',
          src: avUrl,
          alt: prof.user,
          onclick: () => RocketCore.modules.viewer?.showAvatar?.(avUrl, prof.user),
        }));
      }
      head.appendChild(el('span', { className: 'rk-profile-name' }, `@${prof.user}`));
      const badge = RocketCore.modules.profileTools?.createFollowBadge?.(prof.user);
      if (badge) head.appendChild(badge);
      const toolsBtn = el('button', {
        type: 'button',
        className: 'rk-tab rk-tab-active',
        'aria-haspopup': 'menu',
        onclick: () => RocketCore.modules.profileTools?.openToolsMenu?.(toolsBtn, prof.user),
      }, icon('rocket', 14), 'Tools');
      head.appendChild(toolsBtn);

      const tabs = el('div', { className: 'rk-tabs' });
      const me = myName();
      const def = [
        ['posts', tr('menu.posts', 'Posts'), `/${prof.user}/`],
        ['reels', tr('tab.reels', 'Reels'), `/${prof.user}/reels/`],
        ['tagged', 'Tagged', `/${prof.user}/tagged/`],
      ];
      if (me && me.toLowerCase() === prof.user.toLowerCase()) {
        def.splice(2, 0, ['saved', tr('tab.saved', 'Saved'), `/${prof.user}/saved/`]);
      }
      for (const [id, label, href] of def) {
        tabs.appendChild(el('button', {
          type: 'button',
          className: `rk-tab ${prof.tab === id ? 'rk-tab-active' : ''}`,
          onclick: () => go(href),
        }, label));
      }
      contextBar.appendChild(el('div', { className: 'rk-context' }, head, tabs));
    }
  };

  const resetGridData = () => {
    seen.clear();
    seenPosts.clear();
    stories.clear();
    items.length = 0;
    stallCount = 0;
    lastLoadAt = 0;
    lastCountAtLoad = 0;
    loadingMore = false;
    if (grid) {
      grid.replaceChildren(el('div', { className: 'rk-empty-state' },
        el('strong', '', tr('feed.empty', 'Nothing to show here yet.')),
      ));
    }
    if (tray) tray.replaceChildren();
    RocketCore.modules.topbar?.updateCount?.(0);
  };

  const applyLayout = () => {
    if (!grid || !gridLayer) return;
    grid.className = `rk-grid rk-${layoutMode}`;
    grid.style.gridTemplateColumns = layoutMode === 'horizontal'
      ? '1fr'
      : `repeat(auto-fill,minmax(${tileSize}px,1fr))`;
    gridLayer.querySelector('.rk-main')?.classList.toggle('rk-main-square', layoutMode === 'square');
    RocketCore.modules.topbar?.syncLayoutButtons?.(layoutMode);
    if (needsMoreContent()) loadMore(false);
  };

  const setLayout = (id) => {
    if (id === 'list') {
      try { sessionStorage.setItem('gridview-off', '1'); } catch {}
      RocketCore.setShellMode('page');
      RocketCore.modules.topbar?.syncLayoutButtons?.('list');
      return;
    }
    if (!LAYOUT_IDS.has(id)) return;
    layoutMode = id;
    try { sessionStorage.setItem('gridview-off', ''); } catch {}
    settingsSync.updateQuickState({ layout: id }).catch(() => {});
    if (RocketCore.getShellMode() !== 'grid' && RocketCore.routeKind() === 'grid') {
      RocketCore.setShellMode('grid');
    } else {
      applyLayout();
    }
  };

  const resize = (delta) => {
    tileSize = Math.min(520, Math.max(140, tileSize + delta));
    applyLayout();
    settingsSync.updateQuickState({ tileSize }).catch(() => {});
  };

  const togglePause = () => {
    paused = !paused;
    try { sessionStorage.setItem('gridview-paused', paused ? '1' : ''); } catch {}
    setMoreLabel(false);
    RocketCore.modules.topbar?.syncPauseButton?.(paused);
    toast(paused ? tr('app.pause', 'Paused') : tr('app.resume', 'Resumed'), 'info');
    if (!paused) collect();
  };

  const clearIgChromeHide = () => {
    const h = document.querySelectorAll('.rk-ig-hide');
    for (let i = 0; i < h.length; i += 1) h[i].classList.remove('rk-ig-hide');
  };

  const hideIgChromeOnPost = () => {
    const candidates = document.querySelectorAll('svg[aria-label], svg title, a[aria-label]');
    for (let i = 0; i < candidates.length; i += 1) {
      const node = candidates[i];
      if (insideOurs(node)) continue;
      const label = node.tagName === 'TITLE' ? (node.textContent || '') : (node.getAttribute?.('aria-label') || '');
      if (!RE_SIDEBAR_LABEL.test(label.trim())) continue;
      let cur = node.parentElement;
      for (let d = 0; d < 12 && cur && cur !== document.body; d += 1) {
        if (cur.tagName === 'MAIN' || insideOurs(cur)) break;
        const cs = getComputedStyle(cur);
        if (cs.position === 'fixed' || cs.position === 'sticky') {
          const r = cur.getBoundingClientRect();
          if (r.left <= 8 && r.width >= 48 && r.width <= 360 && r.height >= 300) {
            cur.classList.add('rk-ig-hide');
            break;
          }
        }
        cur = cur.parentElement;
      }
    }
    const btns = document.querySelectorAll('div[role="button"],button');
    for (let i = 0; i < btns.length; i += 1) {
      const b = btns[i];
      if (insideOurs(b) || !RE_MSG_PILL.test((b.textContent || '').trim())) continue;
      const r = b.getBoundingClientRect();
      if (r.right > innerWidth - 180 && r.bottom > innerHeight - 180 && r.width < 320) {
        b.classList.add('rk-ig-hide');
      }
    }
  };

  const pageLooksLight = () => {
    try {
      const m = RE_RGB.exec(getComputedStyle(document.body).backgroundColor || '');
      return m ? (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) > 170 : false;
    } catch {
      return false;
    }
  };

  const ensureGridLayer = () => {
    injectStyle('grid', GRID_CSS);
    if (gridLayer) return gridLayer;
    contextBar = el('div', { className: 'rk-context-wrap' });
    tray = el('div', { className: 'rk-stories' });
    const storiesWrap = el('div', { className: 'rk-stories-wrap' }, tray);
    grid = el('div', { className: 'rk-grid' });
    moreBtn = el('button', {
      type: 'button',
      className: 'rk-more',
      onclick: () => loadMore(true),
    }, tr('feed.load_more', 'Load more'));
    const main = el('div', { className: 'rk-main' }, grid, moreBtn);
    gridLayer = el('div', {
      className: 'rk-layer',
      'data-rk-ui': 'grid-layer',
      onscroll: () => {
        scheduleSave();
        if (needsMoreContent()) {
          stallCount = 0;
          loadMore(false);
        }
      },
    }, contextBar, storiesWrap, main);
    gridLayer.addEventListener('wheel', (e) => {
      if (e.deltaY > 12 && needsMoreContent() && !paused) {
        stallCount = 0;
        loadMore(false);
      }
    }, { passive: true });
    registerOwnedRoot(gridLayer);
    document.body.appendChild(gridLayer);
    return gridLayer;
  };

  const destroyGridLayer = () => {
    if (gridLayer) {
      unregisterOwnedRoot(gridLayer);
      gridLayer.remove();
    }
    gridLayer = grid = tray = contextBar = moreBtn = null;
    gridPath = '';
    savedScrollTop = 0;
  };

  const diagnose = () => {
    const articles = [...document.querySelectorAll('article')].filter((a) => !insideOurs(a));
    const info = articles.map(details);
    const report = [
      `Rocket for Desktop (${RocketCore.platformInfo?.appVersion || '0.3.0'})`,
      `path: ${location.pathname === '/' ? '/' : location.pathname.split('/').slice(0, 2).join('/')}`,
      `mode: ${RocketCore.getShellMode()} / layout: ${layoutMode}`,
      `paused: ${paused}`,
      `articles: ${articles.length}`,
      `grid items: ${items.length}`,
      `DOM images: ${postImages().length}`,
      `with author: ${info.filter((i) => i.author).length}`,
      `with time: ${info.filter((i) => i.time).length}`,
      `with caption: ${info.filter((i) => i.caption).length}`,
      `stories: ${stories.size}`,
      `account detected: ${myName() ? 'yes' : 'no'}`,
      `create button: ${findCreateControl() ? 'yes' : 'no'}`,
      `like buttons: ${items.filter((i) => findActionBtn(findArticleFor(i), 'like')).length}/${items.length}`,
      `save buttons: ${items.filter((i) => findActionBtn(findArticleFor(i), 'save')).length}/${items.length}`,
      `last error: ${lastLikeError || 'none'}`,
      `media cache: ${window.__RocketMediaCache ? window.__RocketMediaCache.size : 'absent'}`,
      `friendship cache: ${window.__RocketFriendshipCache ? window.__RocketFriendshipCache.size : 'absent'}`,
      `runs/mutations: ${statsRuns}/${statsMutations}`,
    ].join('\n');

    const box = el('div', { className: 'rk-diag-modal', 'data-rk-ui': 'diag' },
      el('pre', '', report),
      el('div', { className: 'rk-diag-actions' },
        el('button', {
          type: 'button',
          className: 'rk-btn rk-btn-primary',
          onclick: () => copyText(report).then((ok) => {
            if (ok) toast(tr('toast.copied', 'Copied to clipboard'), 'success');
          }),
        }, 'Copy'),
        el('button', {
          type: 'button',
          className: 'rk-btn',
          onclick: () => {
            unregisterOwnedRoot(box);
            box.remove();
          },
        }, 'Close'),
      ),
    );
    registerOwnedRoot(box);
    document.body.appendChild(box);
  };

  const scheduleWork = () => {
    if (collectTimer || document.hidden) return;
    collectTimer = setTimeout(() => {
      collectTimer = 0;
      if (collectRaf) return;
      collectRaf = requestAnimationFrame(() => {
        collectRaf = 0;
        if (RocketCore.isAuthPage()) return;
        applyNativeHygiene();
        if (RocketCore.getShellMode() === 'grid') collect();
        else if (RocketCore.getShellMode() === 'page' && RE_POST_DETAIL.test(location.pathname)) hideIgChromeOnPost();
        RocketCore.modules.profileTools?.sync?.();
        RocketCore.modules.reelsStories?.sync?.();
      });
    }, 180);
  };

  const startWorkObserver = () => {
    if (observer || !document.body || typeof MutationObserver !== 'function') return;
    observer = new MutationObserver((records) => {
      for (let i = 0; i < records.length; i += 1) {
        if (!insideOurs(records[i].target)) {
          statsMutations += 1;
          scheduleWork();
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('load', (e) => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && !insideOurs(t)) scheduleWork();
    }, true);
    safetyTimer = setInterval(() => {
      if (document.hidden || RocketCore.isAuthPage()) return;
      applyNativeHygiene();
      if (RocketCore.getShellMode() === 'grid' && !paused) collect();
      RocketCore.modules.profileTools?.sync?.();
      RocketCore.modules.reelsStories?.sync?.();
    }, 2500);
  };

  const setFeedFilter = (variant) => {
    currentFeedFilter = variant || 'following';
    if (location.pathname !== '/') {
      go(variant === 'favorites' ? '/?variant=favorites' : variant === 'following' ? '/?variant=following' : '/');
      return;
    }
    const targetUrl = variant === 'favorites'
      ? '/?variant=favorites'
      : variant === 'following'
        ? '/?variant=following'
        : '/?variant=home';
    try { history.replaceState(null, '', targetUrl); } catch {}
    resetGridData();
    collect();
    toast(tr(`feed.${variant}`, variant), 'info');
  };

  // Coordinate shell mode across modules
  RocketCore.modules.shell = {
    setMode(nextMode) {
      if (nextMode === 'none') {
        clearTimeout(collectTimer);
        clearTimeout(saveTimer);
        if (collectRaf) cancelAnimationFrame(collectRaf);
        collectTimer = saveTimer = collectRaf = 0;
        RocketCore.modules.viewer?.hide?.();
        RocketCore.modules.menus?.closeMenu?.();
        RocketCore.modules.topbar?.destroy?.();
        clearIgChromeHide();
        destroyGridLayer();
        document.body?.classList?.remove('rk-page-active', 'rk-page-stories', 'rk-post-detail');
        return;
      }

      injectStyle('grid', GRID_CSS);
      startWorkObserver();
      RocketCore.modules.topbar?.ensure?.();
      RocketCore.modules.topbar?.syncMode?.(nextMode);

      const isStory = RocketCore.routeKind() === 'story';
      const isPostDetail = RE_POST_DETAIL.test(location.pathname);
      document.body?.classList?.toggle('rk-page-active', nextMode === 'page' && !isStory && !isPostDetail);
      document.body?.classList?.toggle('rk-page-stories', nextMode === 'page' && isStory);
      document.body?.classList?.toggle('rk-post-detail', nextMode === 'page' && isPostDetail);

      if (nextMode === 'grid') {
        clearIgChromeHide();
        ensureGridLayer();
        const sameRoute = gridPath === location.pathname && items.length > 0;
        gridLayer.style.display = '';
        if (sameRoute) {
          applyLayout();
          if (savedScrollTop > 0) requestAnimationFrame(() => { if (gridLayer) gridLayer.scrollTop = savedScrollTop; });
          if (paused) relinkArticles();
          else collect();
        } else {
          gridPath = location.pathname;
          savedScrollTop = 0;
          renderContextBar();
          resetGridData();
          const restored = restoreSnapshot();
          applyLayout();
          if (!paused || !restored) collect();
        }
      } else {
        if (gridLayer && gridLayer.style.display !== 'none') savedScrollTop = gridLayer.scrollTop;
        saveSnapshot();
        RocketCore.modules.viewer?.hide?.();
        if (gridLayer) gridLayer.style.display = 'none';
        if (isPostDetail) {
          hideIgChromeOnPost();
          setTimeout(hideIgChromeOnPost, 450);
        } else {
          clearIgChromeHide();
        }
      }
      applyNativeHygiene();
      RocketCore.modules.profileTools?.sync?.();
      RocketCore.modules.reelsStories?.sync?.();
    },

    sync({ changed }) {
      if (RocketCore.isAuthPage()) return;
      startWorkObserver();
      if (changed) {
        RocketCore.modules.topbar?.syncActiveNav?.();
        renderContextBar();
      }
      applyNativeHygiene();
      RocketCore.modules.profileTools?.sync?.();
      RocketCore.modules.reelsStories?.sync?.();
    },

    toggle() {
      const cur = RocketCore.getShellMode();
      const next = cur === 'grid' ? 'page' : 'grid';
      try { sessionStorage.setItem('gridview-off', next === 'grid' ? '' : '1'); } catch {}
      RocketCore.setShellMode(next);
      RocketCore.modules.topbar?.syncLayoutButtons?.(next === 'grid' ? layoutMode : 'list');
    },

    diagnose,
  };

  settingsSync.onChange((s) => {
    if (!s || RocketCore.isAuthPage()) return;
    if (s.quickState) {
      if (LAYOUT_IDS.has(s.quickState.layout) && s.quickState.layout !== layoutMode) {
        layoutMode = s.quickState.layout;
      }
      const nextSize = Number(s.quickState.tileSize);
      if (Number.isFinite(nextSize) && nextSize >= 140 && nextSize <= 520) {
        tileSize = nextSize;
      }
      if (gridLayer && RocketCore.getShellMode() === 'grid') applyLayout();
    }
    const nextDefault = s.profile?.feed?.defaultFeed;
    if (nextDefault && nextDefault !== lastDefaultFeed) {
      lastDefaultFeed = nextDefault;
      currentFeedFilter = nextDefault;
    }
    syncAllTiles();
    applyNativeHygiene();
  });

  addEventListener('pagehide', saveSnapshot);

  RocketCore.modules.grid = {
    items: () => items,
    stories: () => stories,
    sourceOf,
    canonicalMediaKey,
    shortcodeFrom,
    userFrom,
    myName,
    findArticleFor,
    findActionBtn,
    ensureArticle,
    triggerPostAction,
    submitInlineComment,
    readComments,
    readPostState,
    details,
    postImages,
    collectStories,
    anchorizeText,
    setLayout,
    getLayout: () => (RocketCore.getShellMode() === 'grid' ? layoutMode : 'list'),
    resize,
    togglePause,
    isPaused: () => paused,
    reload: () => {
      if (paused) {
        toast('Paused — resume before reloading', 'info');
        return;
      }
      try { sessionStorage.removeItem(cacheKey()); } catch {}
      location.reload();
    },
    saveSnapshot,
    go,
    goMine,
    openMessages,
    createPost,
    findCreateControl,
    diagnose,
    renderContextBar,
    pageLooksLight,
    applyNativeHygiene,
    setFeedFilter,
    getFeedFilter: () => currentFeedFilter,
    stats: () => ({
      mode: RocketCore.getShellMode(),
      layout: layoutMode,
      items: items.length,
      seen: seen.size,
      stories: stories.size,
      paused,
      runs: statsRuns,
      mutations: statsMutations,
    }),
  };
};
