{
  // Reels & Stories Extras: Auto-scroll, PiP, Doomscroll limit, Prevent auto-advance, Search viewers
  const REELS_STORIES_CSS = `
.rk-media-fab {
  position: fixed;
  right: 22px;
  bottom: 28px;
  z-index: 2147483645;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.24));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.9));
  color: var(--rk-accent, #F99131);
  box-shadow: var(--rk-shadow, 0 18px 48px rgba(0, 0, 0, 0.5));
  backdrop-filter: var(--rk-blur, blur(24px) saturate(180%));
  -webkit-backdrop-filter: var(--rk-blur, blur(24px) saturate(180%));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 140ms var(--rk-ease, ease);
}
.rk-media-fab:hover {
  transform: scale(1.06);
}
.rk-doom-banner {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 2147483646;
  max-width: min(460px, calc(100vw - 32px));
  padding: 14px 18px;
  border-radius: var(--rk-radius-popover, 22px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.22));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.65));
  backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  display: flex;
  align-items: center;
  gap: 12px;
}
.rk-doom-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}
.rk-doom-text strong {
  color: var(--rk-accent, #F99131);
  font-size: calc(13.5px * var(--rk-scale, 1));
}
.rk-viewer-search-wrap {
  padding: 8px 12px;
  border-bottom: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
}
.rk-viewer-search-input {
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--rk-radius-btn, 10px);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.16));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  color: var(--rk-ink, #fff);
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  outline: none;
}
.rk-viewer-search-input:focus {
  border-color: var(--rk-accent, #F99131);
}
.rk-story-hold-chip {
  position: fixed;
  top: 72px;
  right: 22px;
  z-index: 2147483645;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.88));
  border: 1px solid var(--rk-accent, #F99131);
  color: var(--rk-accent, #F99131);
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: 11.5px;
  font-weight: 600;
  pointer-events: none;
}
`.trim();

  let fabBtn = null;
  let fabMode = '';
  let doomBanner = null;
  let doomDismissedAt = 0;
  let holdChip = null;
  const viewedReelKeys = new Set();
  const hookedVideos = new WeakSet();
  const storyReelUrls = new Map();

  const tr = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const reelsCfg = () => settingsSync.get()?.profile?.reels || {};
  const storiesCfg = () => settingsSync.get()?.profile?.stories || {};

  const removeFab = () => {
    if (fabBtn) {
      unregisterOwnedRoot(fabBtn);
      fabBtn.remove();
      fabBtn = null;
      fabMode = '';
    }
    if (holdChip) {
      unregisterOwnedRoot(holdChip);
      holdChip.remove();
      holdChip = null;
    }
  };

  const removeDoomBanner = () => {
    if (doomBanner) {
      unregisterOwnedRoot(doomBanner);
      doomBanner.remove();
      doomBanner = null;
    }
  };

  const getActiveVideo = () => {
    const vids = document.querySelectorAll('video');
    let best = null;
    let bestArea = 0;
    for (let i = 0; i < vids.length; i += 1) {
      const v = vids[i];
      if (insideOurs(v)) continue;
      const r = v.getBoundingClientRect();
      const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
        * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (area > bestArea) {
        bestArea = area;
        best = v;
      }
    }
    return best;
  };

  const getActiveMediaUrl = () => {
    const v = getActiveVideo();
    if (v) {
      const u = v.currentSrc || v.src || '';
      if (u) return { url: u, isVideo: true, videoEl: v };
    }
    const imgs = document.querySelectorAll('main img, section img');
    let best = null;
    let bestArea = 25000;
    for (let i = 0; i < imgs.length; i += 1) {
      const img = imgs[i];
      if (insideOurs(img)) continue;
      const u = img.currentSrc || img.src || '';
      if (!u.startsWith('https://')) continue;
      const r = img.getBoundingClientRect();
      const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
        * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (area > bestArea) {
        bestArea = area;
        best = img;
      }
    }
    return best ? { url: best.currentSrc || best.src, isVideo: false, videoEl: null } : { url: '', isVideo: false, videoEl: null };
  };

  const togglePiP = () => {
    const v = getActiveVideo();
    if (!v) {
      toast('No active video for Picture-in-Picture', 'error');
      return;
    }
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture?.().catch(() => {});
      return;
    }
    if (typeof v.requestPictureInPicture === 'function') {
      v.requestPictureInPicture().catch(() => {
        toast('Picture-in-Picture is not available for this video', 'error');
      });
      return;
    }
    if (typeof v.webkitSetPresentationMode === 'function') {
      try {
        v.webkitSetPresentationMode(v.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
        return;
      } catch {
        // Fall through to error toast.
      }
    }
    toast('Picture-in-Picture is unsupported in this browser', 'error');
  };

  const advanceToNextReel = () => {
    const nextBtn = document.querySelector('button[aria-label*="Next"], [role="button"][aria-label*="Next"], button[aria-label*="Tiếp"]');
    if (nextBtn && !insideOurs(nextBtn)) {
      nextBtn.click();
      return;
    }
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }));
    } catch {}
    try {
      window.scrollBy({ top: innerHeight * 0.9, behavior: 'smooth' });
    } catch {}
  };

  const handleReels = () => {
    const onReels = location.pathname.startsWith('/reels') || location.pathname.startsWith('/reel/');
    if (!onReels) {
      removeDoomBanner();
      return false;
    }
    injectStyle('reels-stories', REELS_STORIES_CSS);

    if (!fabBtn || fabMode !== 'reels') {
      removeFab();
      fabMode = 'reels';
      fabBtn = el('button', {
        type: 'button',
        className: 'rk-media-fab',
        'data-rk-ui': 'reels-fab',
        title: 'Rocket Reels actions',
        'aria-label': 'Rocket Reels actions',
        'aria-haspopup': 'menu',
        onclick: (e) => {
          e.stopPropagation();
          const active = getActiveMediaUrl();
          const grid = RocketCore.modules.grid;
          const code = grid?.shortcodeFrom?.(location.pathname);
          const art = active.videoEl?.closest('article') || document.querySelector('main article');
          const info = art && grid?.details ? grid.details(art) : {};
          const nativeRepostBtn = art && grid?.findActionBtn ? grid.findActionBtn(art, 'repost') : null;
          RocketCore.modules.menus?.openReelsMenu?.(fabBtn, {
            videoUrl: active.url,
            url: active.url,
            mediaId: code,
            author: info.author || '',
            caption: info.caption || '',
            hasNativeRepost: !!nativeRepostBtn,
            onNativeRepost: nativeRepostBtn ? () => nativeRepostBtn.click() : null,
            onPip: togglePiP,
          });
        },
      }, icon('rocket', 20));
      registerOwnedRoot(fabBtn);
      document.body.appendChild(fabBtn);
    }

    const active = getActiveVideo();
    if (active && !hookedVideos.has(active)) {
      hookedVideos.add(active);
      active.addEventListener('ended', () => {
        if (settingsSync.get()?.quickState?.autoScroll) {
          advanceToNextReel();
        }
      });
    }

    // Track doomscrolling count
    const cfg = reelsCfg();
    const key = location.pathname + '|' + (active?.currentSrc || '');
    if (key.length > 8) viewedReelKeys.add(key);

    if (cfg.disableDoomscroll) {
      const limit = Math.max(1, Number(cfg.doomscrollLimit) || 10);
      if (viewedReelKeys.size > limit && viewedReelKeys.size > doomDismissedAt && !doomBanner) {
        doomBanner = el('div', {
          className: 'rk-doom-banner',
          'data-rk-ui': 'doom-banner',
          role: 'status',
        },
          el('div', { className: 'rk-doom-text' },
            el('strong', '', tr('feed.doomscroll_limit', 'Doomscroll limit reached')),
            el('span', '', `${viewedReelKeys.size} Reels watched this session.`),
          ),
          el('button', {
            type: 'button',
            className: 'rk-btn',
            onclick: () => {
              doomDismissedAt = viewedReelKeys.size + limit;
              removeDoomBanner();
            },
          }, 'Continue'),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-primary',
            onclick: () => {
              removeDoomBanner();
              RocketCore.modules.grid?.go?.('/');
            },
          }, 'Home'),
        );
        registerOwnedRoot(doomBanner);
        document.body.appendChild(doomBanner);
      }
    } else {
      removeDoomBanner();
    }

    return true;
  };

  const getStoryAuthor = () => {
    const m = /^\/stories\/([\w.]+)/.exec(location.pathname);
    return m ? m[1] : '';
  };

  const collectStoryUrls = () => {
    const active = getActiveMediaUrl();
    const author = getStoryAuthor();
    if (active.url && active.url.startsWith('https://')) {
      storyReelUrls.set(active.url, { url: active.url, isVideo: active.isVideo, author });
    }
    const items = [];
    let idx = 0;
    for (const entry of storyReelUrls.values()) {
      if (author && entry.author !== author) continue;
      const mediaId = `${entry.author || 'story'}-${idx}`;
      items.push({
        url: entry.url,
        candidates: RocketCore.modules.menus?.getMediaCandidates?.(mediaId) || [],
        author: entry.author || null,
        mediaId,
        index: idx,
        mediaType: entry.isVideo ? 'video' : 'image',
      });
      idx += 1;
    }
    return items;
  };

  const injectViewerSearch = () => {
    if (!storiesCfg().searchViewers) return;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    for (let i = 0; i < dialogs.length; i += 1) {
      const dlg = dialogs[i];
      if (insideOurs(dlg) || dlg.querySelector('[data-rk-ui="viewer-search"]')) continue;
      const text = (dlg.textContent || '').toLowerCase();
      if (!text.includes('viewer') && !text.includes('người xem') && !text.includes('seen by')) continue;
      const input = el('input', {
        type: 'search',
        className: 'rk-viewer-search-input',
        placeholder: tr('feed.search_viewers', 'Search viewers'),
        'aria-label': tr('feed.search_viewers', 'Search viewers'),
        oninput: () => {
          const q = input.value.trim().toLowerCase();
          const rows = dlg.querySelectorAll('a[href], [role="listitem"]');
          const seenRows = new Set();
          for (let j = 0; j < rows.length; j += 1) {
            const row = rows[j].closest('[role="listitem"]') || rows[j].closest('li') || rows[j].parentElement?.parentElement;
            if (!row || insideOurs(row) || seenRows.has(row)) continue;
            seenRows.add(row);
            const match = !q || (row.textContent || '').toLowerCase().includes(q);
            row.style.display = match ? '' : 'none';
          }
        },
      });
      const wrap = el('div', { className: 'rk-viewer-search-wrap', 'data-rk-ui': 'viewer-search' }, input);
      const header = dlg.firstElementChild;
      if (header && header.nextSibling) dlg.insertBefore(wrap, header.nextSibling);
      else dlg.appendChild(wrap);
    }
  };

  const handleStories = () => {
    if (!location.pathname.startsWith('/stories')) return false;
    injectStyle('reels-stories', REELS_STORIES_CSS);

    const author = getStoryAuthor();
    const active = getActiveMediaUrl();
    if (active.url && active.url.startsWith('https://')) {
      storyReelUrls.set(active.url, { url: active.url, isVideo: active.isVideo, author });
    }

    if (!fabBtn || fabMode !== 'stories') {
      removeFab();
      fabMode = 'stories';
      fabBtn = el('button', {
        type: 'button',
        className: 'rk-media-fab',
        'data-rk-ui': 'story-fab',
        title: 'Rocket Story actions',
        'aria-label': 'Rocket Story actions',
        'aria-haspopup': 'menu',
        onclick: (e) => {
          e.stopPropagation();
          const cur = getActiveMediaUrl();
          RocketCore.modules.menus?.openStoryMenu?.(fabBtn, {
            url: cur.url,
            videoUrl: cur.isVideo ? cur.url : '',
            isVideo: cur.isVideo,
            author: getStoryAuthor(),
            mediaId: `${getStoryAuthor()}-${Date.now()}`,
            onSaveAll: () => {
              const list = collectStoryUrls();
              if (!list.length) {
                toast(
                  cur.url?.startsWith('blob:')
                    ? tr('toast.blob_unsupported', 'Blob media cannot be downloaded directly')
                    : tr('toast.download_failed', 'No story media found'),
                  'error',
                );
                return;
              }
              RocketCore.modules.menus?.enqueueMedia?.(list);
            },
          });
        },
      }, icon('rocket', 20));
      registerOwnedRoot(fabBtn);
      document.body.appendChild(fabBtn);
    }

    // Prevent auto-advance
    const cfg = storiesCfg();
    const v = active.videoEl;
    if (cfg.preventAutoAdvance) {
      if (!holdChip) {
        holdChip = el('div', { className: 'rk-story-hold-chip', 'data-rk-ui': 'story-hold' }, 'Hold');
        registerOwnedRoot(holdChip);
        document.body.appendChild(holdChip);
      }
      if (v && !hookedVideos.has(v)) {
        hookedVideos.add(v);
        v.addEventListener('timeupdate', () => {
          if (storiesCfg().preventAutoAdvance && v.duration && v.currentTime >= v.duration - 0.35) {
            try { v.pause(); } catch {}
          }
        });
        v.addEventListener('ended', () => {
          if (storiesCfg().preventAutoAdvance) {
            try {
              v.currentTime = Math.max(0, (v.duration || 0) - 0.1);
              v.pause();
            } catch {}
          }
        });
      }
    } else if (holdChip) {
      unregisterOwnedRoot(holdChip);
      holdChip.remove();
      holdChip = null;
    }

    // Custom date format for Stories
    const times = document.querySelectorAll('time[datetime]');
    for (let i = 0; i < times.length; i += 1) {
      const t = times[i];
      if (insideOurs(t)) continue;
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

    // Search viewers
    injectViewerSearch();
    return true;
  };

  const sync = () => {
    if (RocketCore.isAuthPage()) {
      removeFab();
      removeDoomBanner();
      return;
    }
    const inReels = handleReels();
    const inStories = !inReels && handleStories();
    if (!inReels && !inStories) {
      removeFab();
      removeDoomBanner();
    }
  };

  settingsSync.onChange(() => {
    if (!RocketCore.isAuthPage()) sync();
  });

  RocketCore.modules.reelsStories = {
    sync,
    togglePiP,
    advanceToNextReel,
  };
};
