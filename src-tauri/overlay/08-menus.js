{
  // Frosted Glass Action Menus & Rocket Confirm/Quality Dialogs
  const MENUS_CSS = `
.rk-popover {
  position: fixed;
  z-index: 2147483647;
  min-width: 228px;
  max-width: min(310px, calc(100vw - 24px));
  padding: 6px;
  border-radius: var(--rk-radius-popover, 22px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.92));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.55));
  backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  -webkit-backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  line-height: 1.35;
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: rk-pop-in 140ms var(--rk-ease, ease);
}

.rk-popover-submenu {
  min-width: 210px;
}

.rk-menu-item {
  appearance: none;
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--rk-ink, #f3f5f8);
  border-radius: 14px;
  padding: 8px 12px;
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms var(--rk-ease, ease), color 120ms var(--rk-ease, ease);
}

.rk-menu-item:hover:not(:disabled),
.rk-menu-item:focus-visible:not(:disabled) {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.18));
  color: var(--rk-ink, #f3f5f8);
  outline: none;
}

.rk-menu-item:disabled {
  opacity: 0.45;
  cursor: default;
}

.rk-menu-item.rk-menu-danger {
  color: var(--rk-danger, #ff6b7a);
}

.rk-menu-item.rk-menu-rocket {
  color: var(--rk-accent, #F99131);
}

.rk-menu-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.rk-menu-left svg {
  flex: none;
  opacity: 0.9;
}

.rk-menu-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rk-menu-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: calc(11.5px * var(--rk-scale, 1));
  color: var(--rk-muted, #8e95a2);
  font-variant-numeric: tabular-nums;
}

.rk-menu-divider {
  height: 1px;
  background: var(--rk-line, rgba(255, 255, 255, 0.14));
  margin: 4px 10px;
}

.rk-menu-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 12px;
  border-radius: 12px;
  font-size: calc(12px * var(--rk-scale, 1));
  color: var(--rk-muted, #8e95a2);
}

.rk-menu-info-val {
  color: var(--rk-ink-2, #d1d5db);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.rk-menu-info.rk-clickable {
  cursor: pointer;
}

.rk-menu-info.rk-clickable:hover {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.14));
  color: var(--rk-ink, #f3f5f8);
}

.rk-menu-chevron {
  display: inline-flex;
  transform: rotate(-90deg);
}

.rk-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.56);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  animation: rk-pop-in 140ms var(--rk-ease, ease);
}

.rk-dialog {
  width: min(400px, calc(100vw - 32px));
  padding: 20px;
  border-radius: var(--rk-radius-popover, 22px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.6));
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rk-dialog h3 {
  margin: 0;
  font-size: calc(15px * var(--rk-scale, 1));
  font-weight: 600;
  color: var(--rk-ink, #f3f5f8);
}

.rk-dialog p {
  margin: 0;
  font-size: calc(13px * var(--rk-scale, 1));
  line-height: 1.5;
  color: var(--rk-ink-2, #c5cbd6);
}

.rk-dialog-input,
.rk-dialog-select {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border-radius: var(--rk-radius-btn, 10px);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.16));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  outline: none;
}

.rk-dialog-input:focus,
.rk-dialog-select:focus {
  border-color: var(--rk-accent, #F99131);
}

.rk-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.rk-btn {
  appearance: none;
  height: 34px;
  padding: 0 14px;
  border-radius: var(--rk-radius-btn, 10px);
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.16));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  font-size: calc(13px * var(--rk-scale, 1));
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: opacity 120ms ease, background-color 120ms ease;
}

.rk-btn:hover {
  opacity: 0.9;
}

.rk-btn-primary {
  background: var(--rk-accent, #F99131);
  border-color: transparent;
  color: #0f0f12;
  font-weight: 600;
}

@keyframes rk-pop-in {
  from { opacity: 0; transform: translateY(-4px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
`.trim();

  let activeMenu = null;
  let activeSubmenu = null;
  let activeMenuAnchor = null;
  let activeMenuOutside = null;
  let activeMenuOutsideTimer = 0;
  let activeDialog = null;

  const ensureMenuStyles = () => {
    injectStyle('menus', MENUS_CSS);
  };

  const tLabel = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const isStripTrackingOn = () => settingsSync.get()?.profile?.stealth?.stripLinkTracking !== false;

  const maybeStripUrl = (url) => {
    if (!url || typeof url !== 'string') return url;
    return isStripTrackingOn() ? stripTracking(url) : url;
  };

  const closeSubmenu = () => {
    if (activeSubmenu) {
      unregisterOwnedRoot(activeSubmenu);
      activeSubmenu.remove();
      activeSubmenu = null;
    }
  };

  const closeMenu = () => {
    if (activeMenuOutsideTimer) {
      clearTimeout(activeMenuOutsideTimer);
      activeMenuOutsideTimer = 0;
    }
    if (activeMenuOutside) {
      removeEventListener('mousedown', activeMenuOutside, true);
      activeMenuOutside = null;
    }
    closeSubmenu();
    if (activeMenu) {
      unregisterOwnedRoot(activeMenu);
      activeMenu.remove();
      activeMenu = null;
    }
    if (activeMenuAnchor) {
      activeMenuAnchor.setAttribute?.('aria-expanded', 'false');
      activeMenuAnchor = null;
    }
  };

  const closeDialog = () => {
    if (activeDialog) {
      unregisterOwnedRoot(activeDialog);
      activeDialog.remove();
      activeDialog = null;
    }
  };

  const clampPosition = (pop, x, y, preferAlignRight = false) => {
    const rect = pop.getBoundingClientRect();
    const w = rect.width || 240;
    const h = rect.height || 180;
    const pad = 12;
    let left = preferAlignRight ? x - w : x;
    let top = y;
    if (left + w > innerWidth - pad) left = innerWidth - w - pad;
    if (left < pad) left = pad;
    if (top + h > innerHeight - pad) top = Math.max(pad, innerHeight - h - pad);
    if (top < pad) top = pad;
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  };

  const openSettingsWindow = (section = null) => {
    closeMenu();
    return ipc.invoke('open_utility_window', {
      kind: 'settings',
      section,
      accountId: ACCOUNT_ID,
    });
  };

  const updateProfileQuick = (patch) => ipc.invoke('update_profile_quick', {
    accountId: ACCOUNT_ID,
    patch: patch || {},
  }).then((res) => {
    if (res && typeof res === 'object') {
      settingsSync.apply(res);
      return res;
    }
    return settingsSync.load();
  });

  const isAllowedCdnHttps = (raw) => {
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

  const getAudioUrl = (mediaId, candidates) => {
    const audioCache = window.__RocketAudioCache;
    if (mediaId && audioCache && typeof audioCache.get === 'function') {
      const hit = audioCache.get(String(mediaId));
      if (isAllowedCdnHttps(hit)) return hit;
    }
    if (Array.isArray(candidates)) {
      for (let i = 0; i < candidates.length; i += 1) {
        const aUrl = candidates[i]?.audioUrl;
        if (isAllowedCdnHttps(aUrl)) return aUrl;
      }
    }
    return null;
  };

  const enqueueMedia = (requests, qualityOverride, opts = {}) => {
    if (!Array.isArray(requests) || !requests.length) {
      toast(tLabel('toast.download_failed', 'Download failed'), 'error');
      return Promise.resolve(false);
    }
    const valid = [];
    let sawBlob = false;
    for (let i = 0; i < requests.length; i += 1) {
      const req = requests[i];
      if (!req || !req.url) continue;
      if (req.url.startsWith('blob:')) {
        sawBlob = true;
        continue;
      }
      if (!req.url.startsWith('https://')) continue;
      const rawCandidates = Array.isArray(req.candidates)
        ? req.candidates.filter((c) => c && typeof c.url === 'string' && c.url.startsWith('https://'))
        : [];
      const cleanCandidates = rawCandidates.map((c) => ({
        url: c.url,
        width: c.width ?? null,
        height: c.height ?? null,
        bitrate: c.bitrate ?? null,
      }));
      const mediaType = req.mediaType || 'image';
      const explicitAudio = isAllowedCdnHttps(req.audioUrl) ? req.audioUrl : null;
      const candidateAudio = getAudioUrl(null, rawCandidates);
      const pairedAudio = explicitAudio
        || candidateAudio
        || ((mediaType === 'video' || mediaType === 'reel') ? getAudioUrl(req.mediaId, null) : null);
      const item = {
        url: req.url,
        candidates: cleanCandidates,
        author: req.author || null,
        mediaId: req.mediaId || null,
        index: req.index != null ? Number(req.index) : i,
        mediaType,
        qualityOverride: qualityOverride || req.qualityOverride || null,
      };
      if (pairedAudio) item.audioUrl = pairedAudio;
      valid.push(item);
    }
    if (!valid.length) {
      toast(
        sawBlob
          ? tLabel('toast.blob_unsupported', 'Blob media cannot be downloaded directly')
          : tLabel('toast.download_failed', 'Download failed'),
        'error',
      );
      return Promise.resolve(false);
    }
    if (!ipc.hasTauri()) {
      toast(tLabel('toast.saved_count', `Saved ${valid.length} items`, { count: valid.length }), 'info');
      return Promise.resolve(true);
    }
    if (!opts.skipFfmpegCheck && valid.some((v) => !!v.audioUrl)) {
      window.__RocketPhase2?.checkFfmpegHintIfNeeded?.(valid);
    }
    return ipc.invoke('enqueue_downloads', {
      accountId: ACCOUNT_ID,
      items: valid,
    })
      .then(() => {
        if (valid.length === 1) {
          toast(tLabel('toast.saved', 'Saved'), 'success');
        } else {
          toast(tLabel('toast.saved_count', `Saved ${valid.length} items`, { count: valid.length }), 'success');
        }
        return true;
      })
      .catch((err) => {
        toast(`${tLabel('toast.download_failed', 'Download failed')}${err ? `: ${err}` : ''}`, 'error');
        return false;
      });
  };

  const confirmDialog = ({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel, bodyExtra }) => {
    ensureMenuStyles();
    closeDialog();
    const backdrop = el('div', {
      className: 'rk-dialog-backdrop',
      'data-rk-ui': 'dialog',
      role: 'dialog',
      'aria-modal': 'true',
      onclick: (e) => {
        if (e.target === backdrop) {
          closeDialog();
          if (typeof onCancel === 'function') onCancel();
        }
      },
    });
    const box = el('div', { className: 'rk-dialog' });
    if (title) box.appendChild(el('h3', '', title));
    if (message) box.appendChild(el('p', '', message));
    if (bodyExtra) box.appendChild(bodyExtra);

    const actions = el('div', { className: 'rk-dialog-actions' });
    const cancelBtn = el('button', {
      type: 'button',
      className: 'rk-btn',
      onclick: () => {
        closeDialog();
        if (typeof onCancel === 'function') onCancel();
      },
    }, cancelLabel || tLabel('toast.cancel', 'Cancel'));
    const okBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-primary',
      onclick: () => {
        closeDialog();
        if (typeof onConfirm === 'function') onConfirm();
      },
    }, confirmLabel || tLabel('toast.confirm', 'Confirm'));

    actions.append(cancelBtn, okBtn);
    box.appendChild(actions);
    backdrop.appendChild(box);
    registerOwnedRoot(backdrop);
    activeDialog = backdrop;
    (document.body || document.documentElement).appendChild(backdrop);
    okBtn.focus?.();
    return backdrop;
  };

  const promptQualityAndDownload = (requests, extraTitle) => {
    const qualityPref = settingsSync.get()?.profile?.downloads?.quality || 'ask';
    if (qualityPref !== 'ask') {
      return enqueueMedia(requests, qualityPref);
    }
    const select = el('select', { className: 'rk-dialog-select', 'aria-label': 'Quality' },
      el('option', { value: 'original' }, 'Original / Highest'),
      el('option', { value: 'high' }, 'High'),
      el('option', { value: 'medium' }, 'Medium'),
      el('option', { value: 'low' }, 'Low'),
    );
    confirmDialog({
      title: extraTitle || tLabel('menu.save', 'Save'),
      message: requests.length > 1
        ? `${requests.length} items ready to download.`
        : 'Choose download quality:',
      bodyExtra: select,
      confirmLabel: tLabel('menu.save', 'Save'),
      onConfirm: () => enqueueMedia(requests, select.value || 'original'),
    });
    return Promise.resolve(false);
  };

  const buildMenuItemEl = (entry, parentPop) => {
    if (!entry) return null;
    if (entry.type === 'divider') {
      return el('div', { className: 'rk-menu-divider', role: 'separator' });
    }
    if (entry.type === 'info') {
      const row = el('div', {
        className: entry.onClick ? 'rk-menu-info rk-clickable' : 'rk-menu-info',
        role: entry.onClick ? 'menuitem' : 'presentation',
        onclick: entry.onClick ? (e) => {
          e.stopPropagation();
          closeMenu();
          entry.onClick();
        } : null,
      },
        el('span', '', entry.label || ''),
        el('span', { className: 'rk-menu-info-val' }, entry.value || '—'),
      );
      return row;
    }

    const cls = ['rk-menu-item'];
    if (entry.danger) cls.push('rk-menu-danger');
    if (entry.rocket) cls.push('rk-menu-rocket');

    const left = el('span', { className: 'rk-menu-left' });
    if (entry.icon) left.appendChild(icon(entry.icon, 16));
    left.appendChild(el('span', { className: 'rk-menu-label' }, entry.label || ''));

    const right = el('span', { className: 'rk-menu-right' });
    if (entry.shortcut) right.appendChild(el('span', '', formatShortcut(entry.shortcut)));
    if (entry.checked) right.appendChild(icon('check', 15, 2.2));
    if (entry.type === 'submenu') {
      const chev = el('span', { className: 'rk-menu-chevron' }, icon('chevronDown', 14));
      right.appendChild(chev);
    }

    const btn = el('button', {
      type: 'button',
      className: cls.join(' '),
      role: entry.checked != null ? 'menuitemcheckbox' : 'menuitem',
      'aria-checked': entry.checked != null ? String(!!entry.checked) : null,
      disabled: !!entry.disabled,
      onclick: (e) => {
        e.stopPropagation();
        if (entry.disabled) return;
        if (entry.type === 'submenu') {
          openSubmenu(btn, entry.items || [], parentPop);
          return;
        }
        if (!entry.keepOpen) closeMenu();
        if (typeof entry.onSelect === 'function') entry.onSelect();
      },
    }, left, right);

    if (entry.type === 'submenu') {
      btn.addEventListener('mouseenter', () => openSubmenu(btn, entry.items || [], parentPop));
    } else {
      btn.addEventListener('mouseenter', closeSubmenu);
    }
    return btn;
  };

  const openSubmenu = (triggerBtn, subItems, parentPop) => {
    closeSubmenu();
    const pop = el('div', {
      className: 'rk-popover rk-popover-submenu',
      'data-rk-ui': 'menu',
      role: 'menu',
    });
    for (let i = 0; i < subItems.length; i += 1) {
      const node = buildMenuItemEl(subItems[i], parentPop);
      if (node) pop.appendChild(node);
    }
    registerOwnedRoot(pop);
    activeSubmenu = pop;
    (document.body || document.documentElement).appendChild(pop);
    const r = triggerBtn.getBoundingClientRect();
    const parentR = parentPop.getBoundingClientRect();
    let x = parentR.right + 6;
    if (x + 220 > innerWidth - 12) x = Math.max(12, parentR.left - 220);
    clampPosition(pop, x, r.top - 4, false);
  };

  const createPopover = ({ anchor, items, label, alignRight = true, includeSettings = true, x, y }) => {
    ensureMenuStyles();
    if (activeMenu && anchor && activeMenuAnchor === anchor) {
      closeMenu();
      return null;
    }
    closeMenu();

    const list = Array.isArray(items) ? items.slice() : [];
    if (includeSettings) {
      list.push({ type: 'divider' });
      list.push({
        label: tLabel('menu.settings', 'Settings'),
        icon: 'rocket',
        rocket: true,
        onSelect: () => openSettingsWindow(null),
      });
    }

    const pop = el('div', {
      className: 'rk-popover',
      'data-rk-ui': 'menu',
      role: 'menu',
      'aria-label': label || 'Rocket menu',
    });
    for (let i = 0; i < list.length; i += 1) {
      const node = buildMenuItemEl(list[i], pop);
      if (node) pop.appendChild(node);
    }

    registerOwnedRoot(pop);
    activeMenu = pop;
    activeMenuAnchor = anchor || null;
    anchor?.setAttribute?.('aria-expanded', 'true');
    (document.body || document.documentElement).appendChild(pop);

    if (typeof x === 'number' && typeof y === 'number') {
      clampPosition(pop, x, y, false);
    } else if (anchor && typeof anchor.getBoundingClientRect === 'function') {
      const r = anchor.getBoundingClientRect();
      clampPosition(pop, alignRight ? r.right : r.left, r.bottom + 8, alignRight);
    } else {
      clampPosition(pop, innerWidth / 2 - 120, 72, false);
    }

    activeMenuOutside = (e) => {
      if (!activeMenu) return;
      const t = e.target;
      if (activeMenu.contains(t) || activeSubmenu?.contains(t) || activeMenuAnchor?.contains?.(t)) {
        return;
      }
      closeMenu();
    };
    activeMenuOutsideTimer = setTimeout(() => {
      activeMenuOutsideTimer = 0;
      if (activeMenu === pop && activeMenuOutside) {
        addEventListener('mousedown', activeMenuOutside, true);
      }
    }, 0);

    return pop;
  };

  const getMediaCandidates = (mediaId) => {
    const cache = window.__RocketMediaCache;
    if (!mediaId || !cache || typeof cache.get !== 'function') return [];
    const hit = cache.get(String(mediaId));
    return Array.isArray(hit) ? hit : [];
  };

  const buildDownloadReqForItem = (item, idx = 0) => {
    const url = item.videoUrl || item.url || '';
    const mediaId = item.mediaId || item.code || null;
    const candidates = getMediaCandidates(mediaId);
    const req = {
      url,
      candidates,
      author: item.info?.author || item.author || null,
      mediaId,
      index: idx,
      mediaType: item.isVideo ? 'video' : 'image',
    };
    const audioUrl = item.isVideo ? getAudioUrl(mediaId, candidates) : null;
    if (audioUrl) req.audioUrl = audioUrl;
    return req;
  };

  const repostWithFallback = (item, triggerNativeFn) => {
    const gridMod = RocketCore.modules.grid;
    const hasNative = !!item?.hasRepost || (item?.article && !!gridMod?.findActionBtn?.(item.article, 'repost'));
    if (hasNative && typeof triggerNativeFn === 'function') {
      triggerNativeFn();
      return;
    }
    const req = buildDownloadReqForItem(item, 0);
    const caption = item?.info?.caption || item?.caption || '';
    enqueueMedia([req]);
    if (caption) {
      copyText(caption);
    }
    toast(tLabel('toast.repost_fallback_done', 'Media saved and caption copied for repost'), 'success');
  };

  const openPostMenu = (anchor, item, opts = {}) => {
    if (!item) return null;
    const gridMod = RocketCore.modules.grid;
    const viewerMod = RocketCore.modules.viewer;
    const url = item.videoUrl || item.url || '';
    const candidates = getMediaCandidates(item.mediaId || item.code);
    // __RocketMediaCache holds resolution variants for ONE media item, not carousel slides.
    const canSaveAll = !!item.isCarousel;
    const caption = item.info?.caption || '';
    const hasNativeRepost = !!item.hasRepost || (item.article && !!gridMod?.findActionBtn?.(item.article, 'repost'));

    const items = [
      {
        label: tLabel('menu.save', 'Save'),
        icon: 'download',
        shortcut: '{mod}S',
        onSelect: () => enqueueMedia([buildDownloadReqForItem(item, 0)]),
      },
    ];

    if (canSaveAll) {
      items.push({
        label: tLabel('menu.save_all', 'Save all'),
        icon: 'carousel',
        onSelect: () => {
          promptQualityAndDownload([buildDownloadReqForItem(item, 0)], tLabel('menu.save_all', 'Save all'));
        },
      });
    }

    items.push({
      label: tLabel('menu.copy_media_url', 'Copy media URL'),
      icon: 'external',
      disabled: !url,
      onSelect: () => {
        const out = maybeStripUrl(url);
        copyText(out).then((ok) => {
          if (ok) toast(tLabel(isStripTrackingOn() && out !== url ? 'toast.link_cleaned' : 'toast.copied', 'Copied to clipboard'), 'success');
        });
      },
    });

    items.push({
      label: hasNativeRepost
        ? tLabel('menu.repost', 'Repost')
        : tLabel('menu.repost_fallback', 'Copy for repost'),
      icon: 'repost',
      onSelect: () => repostWithFallback(item, () => gridMod?.triggerPostAction?.(item, 'repost')),
    });

    items.push({
      label: tLabel('menu.copy_caption', 'Copy caption'),
      icon: 'messages',
      disabled: !caption,
      onSelect: () => {
        copyText(caption).then((ok) => {
          if (ok) toast(tLabel('toast.copied', 'Copied to clipboard'), 'success');
        });
      },
    });

    if (!opts.inViewer && viewerMod && typeof viewerMod.show === 'function') {
      items.push({
        label: tLabel('menu.open_viewer', 'Open viewer'),
        icon: 'grid',
        onSelect: () => {
          const list = gridMod?.items?.() || [];
          const idx = list.indexOf(item);
          if (idx >= 0) viewerMod.show(idx, false);
        },
      });
    }

    return createPopover({ anchor, items, label: 'Post actions', alignRight: true, includeSettings: true });
  };

  const openReelsMenu = (anchor, ctx = {}) => {
    const autoScroll = !!settingsSync.get()?.quickState?.autoScroll;
    const url = ctx.videoUrl || ctx.url || '';
    const caption = ctx.caption || '';
    const hasNativeRepost = !!ctx.hasNativeRepost;

    const items = [
      {
        label: tLabel('menu.auto_scroll', 'Auto-scroll'),
        icon: 'play',
        checked: autoScroll,
        onSelect: () => {
          settingsSync.updateQuickState({ autoScroll: !autoScroll })
            .then(() => toast(
              !autoScroll
                ? `${tLabel('menu.auto_scroll', 'Auto-scroll')}: ON`
                : `${tLabel('menu.auto_scroll', 'Auto-scroll')}: OFF`,
              'info',
            ));
        },
      },
      {
        label: tLabel('menu.pip', 'Picture-in-Picture'),
        icon: 'external',
        onSelect: () => {
          if (typeof ctx.onPip === 'function') ctx.onPip();
        },
      },
      {
        label: tLabel('menu.save', 'Save'),
        icon: 'download',
        disabled: !url,
        onSelect: () => {
          const candidates = getMediaCandidates(ctx.mediaId);
          const audioUrl = getAudioUrl(ctx.mediaId, candidates);
          const req = {
            url,
            candidates,
            author: ctx.author || null,
            mediaId: ctx.mediaId || null,
            index: 0,
            mediaType: 'video',
          };
          if (audioUrl) req.audioUrl = audioUrl;
          enqueueMedia([req]);
        },
      },
      {
        label: tLabel('menu.copy_media_url', 'Copy media URL'),
        icon: 'external',
        disabled: !url,
        onSelect: () => {
          const out = maybeStripUrl(url);
          copyText(out).then((ok) => {
            if (ok) toast(tLabel(isStripTrackingOn() && out !== url ? 'toast.link_cleaned' : 'toast.copied', 'Copied to clipboard'), 'success');
          });
        },
      },
      {
        label: hasNativeRepost
          ? tLabel('menu.repost', 'Repost')
          : tLabel('menu.repost_fallback', 'Copy for repost'),
        icon: 'repost',
        onSelect: () => {
          if (hasNativeRepost && typeof ctx.onNativeRepost === 'function') {
            ctx.onNativeRepost();
          } else {
            if (url) enqueueMedia([{ url, author: ctx.author || null, mediaId: ctx.mediaId || null, index: 0, mediaType: 'video' }]);
            if (caption) copyText(caption);
            toast(tLabel('toast.repost_fallback_done', 'Media saved and caption copied for repost'), 'success');
          }
        },
      },
      {
        label: tLabel('menu.copy_caption', 'Copy caption'),
        icon: 'messages',
        disabled: !caption,
        onSelect: () => {
          copyText(caption).then((ok) => {
            if (ok) toast(tLabel('toast.copied', 'Copied to clipboard'), 'success');
          });
        },
      },
    ];

    return createPopover({ anchor, items, label: 'Reels actions', alignRight: true, includeSettings: true });
  };

  const openStoryMenu = (anchor, ctx = {}) => {
    const stealth = settingsSync.get()?.profile?.stealth || {};
    const storiesHideSeen = !!stealth.storiesHideSeen;
    const excludeList = Array.isArray(stealth.storiesExclude) ? stealth.storiesExclude : [];
    const author = (ctx.author || '').toLowerCase();
    const isExcluded = !!(author && excludeList.some((u) => String(u).toLowerCase() === author));
    const url = ctx.videoUrl || ctx.url || '';

    const items = [
      {
        label: tLabel('menu.save', 'Save'),
        icon: 'download',
        disabled: !url,
        onSelect: () => {
          const candidates = getMediaCandidates(ctx.mediaId);
          const audioUrl = ctx.isVideo ? getAudioUrl(ctx.mediaId, candidates) : null;
          const req = {
            url,
            candidates,
            author: ctx.author || null,
            mediaId: ctx.mediaId || null,
            index: 0,
            mediaType: ctx.isVideo ? 'video' : 'image',
          };
          if (audioUrl) req.audioUrl = audioUrl;
          enqueueMedia([req]);
        },
      },
      {
        label: tLabel('menu.save_all', 'Save all'),
        icon: 'carousel',
        onSelect: () => {
          if (typeof ctx.onSaveAll === 'function') ctx.onSaveAll();
        },
      },
      {
        label: tLabel('menu.copy_media_url', 'Copy media URL'),
        icon: 'external',
        disabled: !url,
        onSelect: () => {
          const out = maybeStripUrl(url);
          copyText(out).then((ok) => {
            if (ok) toast(tLabel(isStripTrackingOn() && out !== url ? 'toast.link_cleaned' : 'toast.copied', 'Copied to clipboard'), 'success');
          });
        },
      },
    ];

    if (storiesHideSeen) {
      items.push({
        label: tLabel('menu.mark_as_seen', 'Mark as seen'),
        icon: 'check',
        onSelect: () => {
          if (typeof window.__RocketAllowOnceSeen === 'function') {
            try {
              window.__RocketAllowOnceSeen(ctx.mediaId || ctx.author || '');
            } catch {
              // Ignore hook failure.
            }
          }
          toast(tLabel('toast.marked_seen', 'Marked as seen'), 'success');
        },
      });
    }

    if (author) {
      items.push({
        label: isExcluded
          ? tLabel('menu.include_stealth', 'Include in stealth mode')
          : tLabel('menu.exclude_stealth', 'Exclude from stealth mode'),
        icon: 'notifications',
        onSelect: () => {
          updateProfileQuick({ toggleStoryExclude: author }).then(() => {
            toast(
              isExcluded
                ? tLabel('toast.stealth_included', 'Included in stealth mode')
                : tLabel('toast.stealth_excluded', 'Excluded from stealth mode'),
              'info',
            );
          }).catch(() => toast(tLabel('toast.download_failed', 'Failed to update setting'), 'error'));
        },
      });
    }

    return createPopover({ anchor, items, label: 'Story actions', alignRight: true, includeSettings: true });
  };

  const openProfileMenu = (anchor, ctx = {}) => {
    const profileToolsMod = RocketCore.modules.profileTools;
    const viewerMod = RocketCore.modules.viewer;
    const username = ctx.username || '';
    const profileUrl = maybeStripUrl(ctx.profileUrl || (username ? `https://www.instagram.com/${username}/` : location.href));
    const copy = (val) => copyText(val || '').then((ok) => {
      if (ok) toast(tLabel('toast.copied', 'Copied to clipboard'), 'success');
    });

    const editSpoof = (field, label, currentVal) => {
      if (!username) return;
      const input = el('input', {
        type: 'text',
        className: 'rk-dialog-input',
        value: currentVal || '',
        placeholder: 'Leave empty to reset',
      });
      confirmDialog({
        title: `${label} (@${username})`,
        message: 'Local display override only. Nothing is sent to Instagram.',
        bodyExtra: input,
        confirmLabel: tLabel('menu.save', 'Save'),
        onConfirm: () => {
          const next = input.value.trim();
          const key = username.toLowerCase();
          const existing = settingsSync.get()?.profile?.profileTools?.statSpoofs?.[key] || {};
          const spoofPatch = {
            username,
            posts: existing.posts || null,
            followers: existing.followers || null,
            following: existing.following || null,
          };
          spoofPatch[field] = next || null;
          updateProfileQuick({ setStatSpoof: spoofPatch }).then(() => {
            profileToolsMod?.applySpoofs?.();
            toast(tLabel('toast.settings_saved', 'Settings saved'), 'success');
          }).catch(() => toast(tLabel('toast.download_failed', 'Failed to update setting'), 'error'));
        },
      });
      setTimeout(() => input.focus?.(), 30);
    };

    const items = [
      {
        label: tLabel('menu.view_image', 'View image'),
        icon: 'profile',
        disabled: !ctx.avatarUrl,
        onSelect: () => {
          if (ctx.avatarUrl && viewerMod?.showAvatar) {
            viewerMod.showAvatar(ctx.avatarUrl, username);
          }
        },
      },
      {
        label: tLabel('menu.save_all_posts', 'Save all posts'),
        icon: 'download',
        onSelect: () => {
          const hasPhase2 = typeof window.__RocketPhase2?.startProfileArchive === 'function';
          if (!hasPhase2 || !username) {
            if (typeof profileToolsMod?.collectAndConfirmSaveAll === 'function') {
              profileToolsMod.collectAndConfirmSaveAll(username);
            }
            return;
          }
          const modeSelect = el('select', { className: 'rk-dialog-select', 'aria-label': 'Archive mode' },
            el('option', { value: 'dom' }, 'DOM-loaded (fast, currently loaded posts)'),
            el('option', { value: 'api' }, 'Full Profile API (paginated archive)'),
          );
          const capSelect = el('select', { className: 'rk-dialog-select', 'aria-label': 'Batch cap' },
            el('option', { value: '100' }, '100 posts'),
            el('option', { value: '250' }, '250 posts'),
            el('option', { value: '500' }, '500 posts'),
            el('option', { value: '0' }, 'All posts'),
          );
          capSelect.style.display = 'none';
          const qualityPref = settingsSync.get()?.profile?.downloads?.quality || 'ask';
          const qualitySelect = qualityPref === 'ask'
            ? el('select', { className: 'rk-dialog-select', 'aria-label': 'Quality' },
              el('option', { value: 'original' }, 'Original / Highest'),
              el('option', { value: 'high' }, 'High'),
              el('option', { value: 'medium' }, 'Medium'),
              el('option', { value: 'low' }, 'Low'),
            )
            : null;
          if (qualitySelect) qualitySelect.style.display = 'none';
          modeSelect.addEventListener('change', () => {
            const isApi = modeSelect.value === 'api';
            capSelect.style.display = isApi ? '' : 'none';
            if (qualitySelect) qualitySelect.style.display = isApi ? '' : 'none';
          });
          const bodyWrap = el('div', { style: 'display:flex;flex-direction:column;gap:8px;' },
            modeSelect,
            capSelect,
            qualitySelect,
          );
          confirmDialog({
            title: tLabel('menu.save_all_posts', 'Save all posts'),
            message: `Choose how to archive posts from @${username}:`,
            bodyExtra: bodyWrap,
            confirmLabel: 'Continue',
            onConfirm: () => {
              if (modeSelect.value === 'api') {
                window.__RocketPhase2.startProfileArchive({
                  username,
                  maxItems: Number(capSelect.value) || 0,
                  quality: qualitySelect ? qualitySelect.value : qualityPref,
                });
              } else if (typeof profileToolsMod?.collectAndConfirmSaveAll === 'function') {
                profileToolsMod.collectAndConfirmSaveAll(username);
              }
            },
          });
        },
      },
      {
        type: 'submenu',
        label: tLabel('menu.copy_to_clipboard', 'Copy to clipboard'),
        icon: 'messages',
        items: [
          { label: tLabel('menu.username', 'Username'), onSelect: () => copy(username) },
          { label: tLabel('menu.profile_url', 'Profile URL'), onSelect: () => copy(profileUrl) },
          { label: tLabel('menu.bio', 'Bio'), disabled: !ctx.bio, onSelect: () => copy(ctx.bio) },
          { label: tLabel('menu.posts', 'Posts'), disabled: !ctx.posts, onSelect: () => copy(ctx.posts) },
          { label: tLabel('menu.followers', 'Followers'), disabled: !ctx.followers, onSelect: () => copy(ctx.followers) },
          { label: tLabel('menu.following', 'Following'), disabled: !ctx.following, onSelect: () => copy(ctx.following) },
        ],
      },
      { type: 'divider' },
      {
        type: 'info',
        label: ctx.isPrivate ? tLabel('menu.profile_private', 'Private profile') : tLabel('menu.profile_public', 'Public profile'),
        value: ctx.isPrivate ? 'Private' : 'Public',
      },
      {
        type: 'info',
        label: tLabel('menu.posts', 'Posts'),
        value: ctx.posts || '—',
        onClick: () => editSpoof('posts', tLabel('menu.posts', 'Posts'), ctx.posts),
      },
      {
        type: 'info',
        label: tLabel('menu.followers', 'Followers'),
        value: ctx.followers || '—',
        onClick: () => editSpoof('followers', tLabel('menu.followers', 'Followers'), ctx.followers),
      },
      {
        type: 'info',
        label: tLabel('menu.following', 'Following'),
        value: ctx.following || '—',
        onClick: () => editSpoof('following', tLabel('menu.following', 'Following'), ctx.following),
      },
    ];

    return createPopover({ anchor, items, label: 'Profile tools', alignRight: true, includeSettings: true });
  };

  const openRocketMenu = (anchor) => {
    const themeOrder = ['oled', 'dark', 'light', 'system'];
    const currentTheme = settingsSync.get()?.profile?.appearance?.theme || 'oled';
    const nextTheme = themeOrder[(themeOrder.indexOf(currentTheme) + 1) % themeOrder.length];
    const discreetOn = !!settingsSync.get()?.quickState?.discreetMode;

    const items = [
      {
        label: tLabel('menu.downloads', 'Downloads'),
        icon: 'download',
        onSelect: () => ipc.invoke('open_utility_window', { kind: 'downloads', section: null, accountId: ACCOUNT_ID }),
      },
      {
        label: tLabel('downloads.tab_retained', 'Retained DMs'),
        icon: 'messages',
        onSelect: () => ipc.invoke('open_utility_window', { kind: 'retained-dms', section: null, accountId: ACCOUNT_ID }),
      },
      {
        label: tLabel('menu.call_recordings', 'Call Recordings'),
        icon: 'video',
        onSelect: () => ipc.invoke('open_utility_window', {
          kind: 'downloads',
          section: 'call-recordings',
          accountId: ACCOUNT_ID,
        }),
      },
      {
        label: tLabel('menu.discreet_mode', 'Discreet mode'),
        icon: 'moon',
        shortcut: '{mod}Shift+D',
        checked: discreetOn,
        onSelect: () => toggleDiscreet(),
      },
      {
        label: `${tLabel('menu.theme', 'Theme')}: ${currentTheme.toUpperCase()} → ${nextTheme.toUpperCase()}`,
        icon: currentTheme === 'light' ? 'sun' : 'moon',
        onSelect: () => {
          updateProfileQuick({ theme: nextTheme }).catch(() => {});
        },
      },
    ];

    return createPopover({ anchor, items, label: 'Rocket', alignRight: false, includeSettings: true });
  };

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activeMenu) {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
      } else if (activeDialog) {
        e.preventDefault();
        e.stopPropagation();
        closeDialog();
      }
    }
  }, true);

  RocketCore.modules.menus = {
    createPopover,
    closeMenu,
    closeDialog,
    confirmDialog,
    promptQualityAndDownload,
    enqueueMedia,
    openPostMenu,
    openReelsMenu,
    openStoryMenu,
    openProfileMenu,
    openRocketMenu,
    openSettingsWindow,
    updateProfileQuick,
    maybeStripUrl,
    getMediaCandidates,
    getAudioUrl,
  };
};
