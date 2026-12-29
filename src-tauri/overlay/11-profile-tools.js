{
  // Profile Tools: Follow-back badges, Profile popover button, Save all posts, Local statSpoofs
  const PROFILE_CSS = `
.rk-follow-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(11.5px * var(--rk-scale, 1));
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
}
.rk-follow-badge.rk-follows-yes {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.18));
  color: var(--rk-accent, #F99131);
  border-color: var(--rk-accent, #F99131);
}
.rk-follow-badge.rk-follows-no {
  background: rgba(255, 107, 122, 0.14);
  color: var(--rk-danger, #ff6b7a);
  border-color: var(--rk-danger, #ff6b7a);
}
.rk-prof-trigger {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  background: var(--rk-glass, rgba(24, 26, 34, 0.78));
  color: var(--rk-ink, #f3f5f8);
  backdrop-filter: var(--rk-blur, blur(20px));
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(12px * var(--rk-scale, 1));
  font-weight: 600;
  cursor: pointer;
  margin-left: 8px;
}
.rk-prof-trigger:hover {
  border-color: var(--rk-accent, #F99131);
  color: var(--rk-accent, #F99131);
}
`.trim();

  const RE_FOLLOWS_YOU = /\bfollows you\b|theo dõi bạn/i;
  const RE_PRIVATE_TEXT = /this account is private|tài khoản này ở chế độ riêng tư/i;

  const tr = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const toolsCfg = () => settingsSync.get()?.profile?.profileTools || {};

  const getFriendship = (username) => {
    if (!username) return null;
    const key = String(username).toLowerCase();
    const cache = window.__RocketFriendshipCache;
    if (cache && typeof cache.get === 'function') {
      const hit = cache.get(key);
      if (hit && typeof hit.followedBy === 'boolean') return hit;
    }
    return null;
  };

  const createFollowBadge = (username, rowTextHint = '') => {
    if (toolsCfg().followBackBadge === false) return null;
    const f = getFriendship(username);
    let followedBy = null;
    if (f) {
      followedBy = !!f.followedBy;
    } else if (rowTextHint && RE_FOLLOWS_YOU.test(rowTextHint)) {
      followedBy = true;
    }
    if (followedBy === null) return null;

    injectStyle('profile', PROFILE_CSS);
    return el('span', {
      className: `rk-follow-badge ${followedBy ? 'rk-follows-yes' : 'rk-follows-no'}`,
      'data-rk-ui': 'follow-badge',
      dataset: { rkFollowUser: String(username || '').toLowerCase() },
    }, followedBy
      ? tr('feed.follows_you', 'Follows you')
      : tr('feed.not_following_you', 'Not following you'));
  };

  const readProfileStatsFromDom = () => {
    const header = document.querySelector('main header');
    if (!header) return { posts: '', followers: '', following: '', bio: '', avatarUrl: '', isPrivate: false };

    const grid = RocketCore.modules.grid;
    const imgs = header.querySelectorAll('img');
    let avatarUrl = '';
    for (let i = 0; i < imgs.length; i += 1) {
      const src = grid?.sourceOf?.(imgs[i]) || (imgs[i].currentSrc?.startsWith('https://') ? imgs[i].currentSrc : '');
      if (src) { avatarUrl = src; break; }
    }

    let posts = '';
    let followers = '';
    let following = '';
    const statItems = header.querySelectorAll('ul li');
    if (statItems.length >= 3) {
      const extract = (li) => {
        const span = li.querySelector('span[title], span');
        return (span?.getAttribute('title') || span?.textContent || li.textContent || '').trim();
      };
      posts = extract(statItems[0]);
      followers = extract(statItems[1]);
      following = extract(statItems[2]);
    } else {
      const links = header.querySelectorAll('a[href*="/followers"], a[href*="/following"]');
      for (let i = 0; i < links.length; i += 1) {
        const href = links[i].getAttribute('href') || '';
        const text = (links[i].textContent || '').trim();
        if (href.includes('/followers') && !followers) followers = text;
        if (href.includes('/following') && !following) following = text;
      }
    }

    let bio = '';
    const h1 = header.querySelector('h1');
    const sections = header.querySelectorAll('section');
    const lastSec = sections[sections.length - 1];
    if (lastSec) {
      const bioSpan = lastSec.querySelector('span[dir="auto"]');
      bio = (bioSpan?.textContent || '').trim();
    }
    if (!bio && h1?.nextElementSibling) bio = (h1.nextElementSibling.textContent || '').trim();

    const mainText = (document.querySelector('main')?.textContent || '').slice(0, 1200);
    const isPrivate = RE_PRIVATE_TEXT.test(mainText);
    return { posts, followers, following, bio, avatarUrl, isPrivate };
  };

  const getSpoofFor = (username) => {
    if (!username) return null;
    const map = toolsCfg().statSpoofs;
    if (!map || typeof map !== 'object') return null;
    return map[String(username).toLowerCase()] || null;
  };

  const readProfileInfo = (username) => {
    const raw = readProfileStatsFromDom();
    const spoof = getSpoofFor(username);
    return {
      username,
      profileUrl: username ? `https://www.instagram.com/${username}/` : location.href,
      avatarUrl: raw.avatarUrl,
      bio: raw.bio,
      isPrivate: raw.isPrivate,
      posts: spoof?.posts || raw.posts,
      followers: spoof?.followers || raw.followers,
      following: spoof?.following || raw.following,
    };
  };

  const applySpoofs = () => {
    const match = RocketCore.profilePathMatch(location.pathname);
    if (!match) return;
    const spoof = getSpoofFor(match.user);
    const header = document.querySelector('main header');
    if (!header) return;
    const lis = header.querySelectorAll('ul li');
    if (lis.length < 3) return;
    const fields = ['posts', 'followers', 'following'];
    for (let i = 0; i < 3; i += 1) {
      const li = lis[i];
      const target = li.querySelector('a span span, span span, span') || li;
      if (!target) continue;
      if (!target.dataset.rkOrigStat) target.dataset.rkOrigStat = target.textContent || '';
      const val = spoof?.[fields[i]];
      if (val) {
        if (target.textContent !== val) target.textContent = val;
      } else if (target.dataset.rkOrigStat && target.textContent !== target.dataset.rkOrigStat) {
        target.textContent = target.dataset.rkOrigStat;
      }
    }
  };

  const openToolsMenu = (anchor, username) => {
    const info = readProfileInfo(username);
    RocketCore.modules.menus?.openProfileMenu?.(anchor, info);
  };

  const collectAndConfirmSaveAll = (username) => {
    const grid = RocketCore.modules.grid;
    const menus = RocketCore.modules.menus;
    const collected = [];
    const seen = new Set();

    const gridItems = grid?.items?.() || [];
    if (RocketCore.getShellMode() === 'grid' && gridItems.length) {
      for (let i = 0; i < gridItems.length; i += 1) {
        const it = gridItems[i];
        const url = it.videoUrl || it.url;
        if (!url || !url.startsWith('https://') || seen.has(url)) continue;
        seen.add(url);
        collected.push({
          url,
          candidates: menus?.getMediaCandidates?.(it.code) || [],
          author: username || it.info?.author || null,
          mediaId: it.code || null,
          index: collected.length,
          mediaType: it.isVideo ? 'video' : 'image',
        });
      }
    } else {
      const anchors = document.querySelectorAll('main a[href*="/p/"], main a[href*="/reel/"]');
      for (let i = 0; i < anchors.length; i += 1) {
        const a = anchors[i];
        if (insideOurs(a)) continue;
        const img = a.querySelector('img');
        const vid = a.querySelector('video');
        const url = grid?.sourceOf?.(vid) || grid?.sourceOf?.(img);
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const code = grid?.shortcodeFrom?.(a.getAttribute('href'));
        collected.push({
          url,
          candidates: menus?.getMediaCandidates?.(code) || [],
          author: username || null,
          mediaId: code || null,
          index: collected.length,
          mediaType: vid || (a.getAttribute('href') || '').includes('/reel/') ? 'video' : 'image',
        });
      }
    }

    if (!collected.length) {
      toast(tr('feed.empty', 'No loaded posts found to save.'), 'info');
      return;
    }

    const qualityPref = settingsSync.get()?.profile?.downloads?.quality || 'ask';
    const qualitySelect = qualityPref === 'ask'
      ? el('select', { className: 'rk-dialog-select', 'aria-label': 'Quality' },
        el('option', { value: 'original' }, 'Original / Highest'),
        el('option', { value: 'high' }, 'High'),
        el('option', { value: 'medium' }, 'Medium'),
        el('option', { value: 'low' }, 'Low'),
      )
      : null;

    menus?.confirmDialog?.({
      title: tr('menu.save_all_posts', 'Save all posts'),
      message: `Queue ${collected.length} loaded posts from @${username || 'profile'}?`,
      bodyExtra: qualitySelect,
      confirmLabel: tr('menu.save', 'Save'),
      onConfirm: () => menus?.enqueueMedia?.(collected, qualitySelect ? qualitySelect.value : qualityPref),
    });
  };

  const attachNativeHeaderTools = (username) => {
    const header = document.querySelector('main header');
    if (!header || insideOurs(header)) return;
    injectStyle('profile', PROFILE_CSS);

    let badge = header.querySelector('[data-rk-ui="follow-badge"]');
    if (!badge) {
      const created = createFollowBadge(username, header.textContent || '');
      if (created) {
        const titleRow = header.querySelector('h2, h1')?.parentElement || header;
        titleRow.appendChild(created);
      }
    }

    let trigger = header.querySelector('[data-rk-ui="profile-tools-btn"]');
    if (!trigger && (toolsCfg().viewImage !== false || toolsCfg().copyMenu !== false || toolsCfg().showStats !== false)) {
      trigger = el('button', {
        type: 'button',
        className: 'rk-prof-trigger',
        'data-rk-ui': 'profile-tools-btn',
        'aria-haspopup': 'menu',
        onclick: (e) => {
          e.stopPropagation();
          openToolsMenu(trigger, username);
        },
      }, icon('rocket', 13), 'Tools');
      const titleRow = header.querySelector('h2, h1')?.parentElement || header;
      titleRow.appendChild(trigger);
    }
  };

  const annotateFollowingDialogs = () => {
    if (toolsCfg().followBackBadge === false) return;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    for (let i = 0; i < dialogs.length; i += 1) {
      const dlg = dialogs[i];
      if (insideOurs(dlg)) continue;
      const rows = dlg.querySelectorAll('a[href]');
      for (let j = 0; j < rows.length; j += 1) {
        const a = rows[j];
        if (a.querySelector('img')) continue;
        const row = a.closest('div[role="listitem"]') || a.parentElement?.parentElement;
        if (!row || row.querySelector('[data-rk-ui="follow-badge"]')) continue;
        const u = RocketCore.modules.grid?.userFrom?.(a);
        if (!u || RESERVED.has(u.toLowerCase())) continue;
        const badge = createFollowBadge(u, row.textContent || '');
        if (badge) a.parentElement?.appendChild(badge);
      }
    }
  };

  const sync = () => {
    if (RocketCore.isAuthPage()) return;
    const match = RocketCore.profilePathMatch(location.pathname);
    if (match) {
      attachNativeHeaderTools(match.user);
      applySpoofs();
    }
    annotateFollowingDialogs();
  };

  settingsSync.onChange(() => {
    if (!RocketCore.isAuthPage()) sync();
  });

  RocketCore.modules.profileTools = {
    sync,
    createFollowBadge,
    readProfileInfo,
    applySpoofs,
    openToolsMenu,
    collectAndConfirmSaveAll,
  };
};
