{
  // Fullscreen Media & Zoomable Avatar Viewer
  const VIEWER_CSS = `
.rk-viewer {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px;
  background: rgba(6, 7, 10, 0.88);
  backdrop-filter: var(--rk-blur, blur(28px) saturate(160%));
  -webkit-backdrop-filter: var(--rk-blur, blur(28px) saturate(160%));
  color: var(--rk-ink, #f3f5f8);
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  animation: rk-pop-in 150ms var(--rk-ease, ease);
}
.rk-modal-post {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(300px, 380px);
  width: min(1080px, 100%);
  height: min(760px, calc(100vh - 56px));
  overflow: hidden;
  border-radius: var(--rk-radius-popover, 22px);
  background: var(--rk-surface, #121216);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.65));
}
.rk-modal-media {
  position: relative;
  min-width: 0;
  min-height: 0;
  background: #050507;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.rk-modal-media img,
.rk-modal-media video {
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  transition: transform 140ms var(--rk-ease, ease);
}
.rk-nav-arrow {
  appearance: none;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 38px;
  height: 38px;
  padding: 0;
  border-radius: 50%;
  background: rgba(18, 20, 26, 0.72);
  color: #f3f5f8;
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(14px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.rk-nav-arrow:hover {
  background: var(--rk-accent, #F99131);
  color: #0f0f12;
  border-color: transparent;
}
.rk-nav-prev { left: 12px; }
.rk-nav-next { right: 12px; }
.rk-slide-counter {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(18, 20, 26, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 12px;
  color: #f3f5f8;
  font-variant-numeric: tabular-nums;
}
.rk-modal-side {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-left: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
  background: var(--rk-surface, #121216);
}
.rk-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
}
.rk-modal-author {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.rk-modal-head-btns {
  display: flex;
  align-items: center;
  gap: 4px;
}
.rk-modal-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rk-modal-caption {
  margin: 0;
  font-size: calc(13.5px * var(--rk-scale, 1));
  line-height: 1.6;
  color: var(--rk-ink-2, #d1d5db);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.rk-modal-comments {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
}
.rk-modal-comment {
  font-size: calc(13px * var(--rk-scale, 1));
  line-height: 1.45;
  color: var(--rk-ink-2, #d1d5db);
  overflow-wrap: anywhere;
}
.rk-modal-comment b {
  color: var(--rk-ink, #fff);
  font-weight: 600;
  margin-right: 6px;
}
.rk-modal-comment .rk-time {
  margin-left: 6px;
  font-size: calc(11px * var(--rk-scale, 1));
}
.rk-modal-foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px 14px;
  border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
}
.rk-modal-actions-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.rk-comment-form {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rk-comment-input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border-radius: var(--rk-radius-btn, 10px);
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
  outline: 0;
  font: inherit;
  color: var(--rk-ink, #fff);
}
.rk-comment-input:focus {
  border-color: var(--rk-accent, #F99131);
}
.rk-modal-sublink {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: calc(12px * var(--rk-scale, 1));
  color: var(--rk-muted, #8e95a2);
}
.rk-avatar-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  max-width: calc(100vw - 48px);
  max-height: calc(100vh - 48px);
}
.rk-avatar-frame {
  width: min(76vw, 76vh);
  height: min(76vw, 76vh);
  border-radius: 22px;
  overflow: hidden;
  background: #050507;
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.22));
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.7));
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
}
.rk-avatar-frame img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  pointer-events: none;
}
.rk-zoom-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.92));
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 12px 32px rgba(0, 0, 0, 0.5));
}
@media (max-width: 780px) {
  .rk-modal-post {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(220px, 46%) 1fr;
    height: calc(100vh - 32px);
  }
  .rk-modal-side {
    border-left: 0;
    border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
  }
}
`.trim();

  let viewerEl = null;
  let currentIndex = 0;
  let currentSlide = 0;
  let currentItem = null;
  let isAvatarMode = false;

  const tr = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const hide = () => {
    if (viewerEl) {
      unregisterOwnedRoot(viewerEl);
      viewerEl.remove();
      viewerEl = null;
    }
    currentItem = null;
    isAvatarMode = false;
  };

  const isActionHidden = (kind) => {
    const arr = settingsSync.get()?.profile?.feed?.hiddenActions;
    return Array.isArray(arr) && arr.includes(kind);
  };

  const downloadCurrent = () => {
    const menus = RocketCore.modules.menus;
    if (currentItem) {
      const mediaId = currentItem.mediaId || currentItem.code || null;
      const cands = menus?.getMediaCandidates?.(mediaId) || [];
      const slideUrl = currentItem.videoUrl || currentItem.url;
      if (slideUrl && slideUrl.startsWith('blob:')) {
        toast(tr('toast.blob_unsupported', 'Blob media cannot be downloaded directly'), 'error');
        return;
      }
      const isVideo = currentItem.isVideo || /\.mp4/i.test(slideUrl || '');
      const audioUrl = isVideo ? (menus?.getAudioUrl?.(mediaId, cands) || null) : null;
      const req = {
        url: slideUrl,
        candidates: cands,
        author: currentItem.info?.author || null,
        mediaId,
        index: 0,
        mediaType: isVideo ? 'video' : 'image',
      };
      if (audioUrl) {
        req.audioUrl = audioUrl;
        if (window.__RocketPhase2?.checkFfmpegHintIfNeeded) {
          window.__RocketPhase2.checkFfmpegHintIfNeeded([req]);
        } else if (ipc?.hasTauri?.()) {
          ipc.invoke('check_ffmpeg').then((status) => {
            if (status && status.available === false) {
              toast(`Video + audio muxing needs ffmpeg (${status.installHint || 'ffmpeg'})`, 'info');
            }
          }).catch(() => {});
        }
      }
      menus?.enqueueMedia?.([req], null, { skipFfmpegCheck: true });
      return;
    }
    const grid = RocketCore.modules.grid;
    const media = document.querySelectorAll('img,video');
    let best = null;
    let bestArea = 40000;
    for (let i = 0; i < media.length; i += 1) {
      const m = media[i];
      if (insideOurs(m)) continue;
      const r = m.getBoundingClientRect();
      const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0))
        * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (area > bestArea) {
        bestArea = area;
        best = m;
      }
    }
    if (!best) {
      toast(tr('toast.download_failed', 'No media found to save'), 'error');
      return;
    }
    const rawUrl = best.currentSrc || best.src || '';
    if (rawUrl.startsWith('blob:')) {
      toast(tr('toast.blob_unsupported', 'Blob media cannot be downloaded directly'), 'error');
      return;
    }
    const url = grid?.sourceOf?.(best) || (rawUrl.startsWith('https://') ? rawUrl : '');
    if (!url) {
      toast(tr('toast.download_failed', 'No media found to save'), 'error');
      return;
    }
    menus?.enqueueMedia?.([{
      url,
      candidates: [],
      author: null,
      mediaId: null,
      index: 0,
      mediaType: best.tagName === 'VIDEO' ? 'video' : 'image',
    }]);
  };

  const makeIconAct = (name, title, onclick, label = '', cls = '') => {
    const b = el('button', {
      type: 'button',
      className: `rk-act ${cls}`.trim(),
      title,
      'aria-label': title,
      onclick: (e) => {
        e.stopPropagation();
        onclick(b);
      },
    }, icon(name, 16));
    if (label) b.appendChild(el('span', '', label));
    return b;
  };

  const show = (index, focusComment = false) => {
    const grid = RocketCore.modules.grid;
    const menus = RocketCore.modules.menus;
    const list = grid?.items?.() || [];
    if (!list.length) return;
    injectStyle('viewer', VIEWER_CSS);
    hide();

    currentIndex = (index + list.length) % list.length;
    currentSlide = 0;
    const item = list[currentIndex];
    currentItem = item;
    isAvatarMode = false;

    // __RocketMediaCache stores resolution variants for ONE media item, not carousel slides.
    const slides = [{ url: item.videoUrl || item.url, isVideo: !!(item.isVideo && item.videoUrl) }];

    const mediaBox = el('div', { className: 'rk-modal-media' });
    let slideCounterEl = null;

    const renderSlide = () => {
      mediaBox.replaceChildren();
      const s = slides[currentSlide] || slides[0];
      if (s.isVideo && s.url) {
        const v = el('video', {
          src: s.url,
          poster: item.url,
          controls: true,
          autoplay: true,
          playsinline: true,
        });
        mediaBox.appendChild(v);
      } else {
        mediaBox.appendChild(el('img', {
          src: s.url || item.url,
          alt: item.info?.author ? `Photo by ${item.info.author}` : 'Instagram media',
        }));
      }
      if (slides.length > 1) {
        slideCounterEl = el('div', { className: 'rk-slide-counter' }, `${currentSlide + 1} / ${slides.length}`);
        mediaBox.appendChild(slideCounterEl);
        mediaBox.append(
          el('button', {
            type: 'button',
            className: 'rk-nav-arrow rk-nav-prev',
            title: 'Previous slide',
            onclick: (e) => {
              e.stopPropagation();
              currentSlide = (currentSlide - 1 + slides.length) % slides.length;
              renderSlide();
            },
          }, icon('back', 18)),
          el('button', {
            type: 'button',
            className: 'rk-nav-arrow rk-nav-next',
            title: 'Next slide',
            onclick: (e) => {
              e.stopPropagation();
              currentSlide = (currentSlide + 1) % slides.length;
              renderSlide();
            },
          }, icon('next', 18)),
        );
      } else if (list.length > 1) {
        mediaBox.append(
          el('button', {
            type: 'button',
            className: 'rk-nav-arrow rk-nav-prev',
            title: 'Previous post (←)',
            onclick: (e) => { e.stopPropagation(); show(currentIndex - 1); },
          }, icon('back', 18)),
          el('button', {
            type: 'button',
            className: 'rk-nav-arrow rk-nav-next',
            title: 'Next post (→)',
            onclick: (e) => { e.stopPropagation(); show(currentIndex + 1); },
          }, icon('next', 18)),
        );
      }
    };
    renderSlide();

    const authorText = item.info?.author ? `@${item.info.author}` : 'Instagram';
    const timeText = item.info?.datetime
      ? formatDate(item.info.datetime, settingsSync.get()?.profile?.feed?.dateFormat || 'relative', settingsSync.getLang())
      : (item.info?.time || `${currentIndex + 1} / ${list.length}`);

    const menuBtn = makeIconAct('rocket', 'Actions', (b) => menus?.openPostMenu?.(b, item, { inViewer: true }));
    const closeBtn = makeIconAct('close', 'Close (Esc)', hide);
    const head = el('div', { className: 'rk-modal-header' },
      el('div', { className: 'rk-modal-author' },
        el('span', { className: 'rk-author' }, authorText),
        el('span', { className: 'rk-time' }, timeText),
      ),
      el('div', { className: 'rk-modal-head-btns' }, menuBtn, closeBtn),
    );

    const body = el('div', { className: 'rk-modal-body' });
    if (item.info?.caption) {
      const cap = el('p', { className: 'rk-modal-caption' });
      if (grid?.anchorizeText) grid.anchorizeText(cap, item.info.caption);
      else cap.textContent = item.info.caption;
      body.appendChild(cap);
    }

    const appendCommentRow = (container, c) => {
      const row = el('div', { className: 'rk-modal-comment' });
      if (c.author) row.appendChild(el('b', '', c.author));
      const span = el('span', '');
      if (grid?.anchorizeText) grid.anchorizeText(span, c.text || '');
      else span.textContent = c.text || '';
      row.appendChild(span);
      if (c.time) row.appendChild(el('span', { className: 'rk-time' }, c.time));
      container.appendChild(row);
    };

    const liveComments = grid?.readComments?.(grid.findArticleFor(item), item.info?.author, item.info?.caption) || [];
    const merged = liveComments.slice();
    const seenC = new Set(liveComments.map((c) => `${c.author}:${c.text}`));
    if (Array.isArray(item.localComments)) {
      for (const c of item.localComments) {
        const k = `${c.author}:${c.text}`;
        if (!seenC.has(k)) { seenC.add(k); merged.push(c); }
      }
    }
    let commentsList = null;
    if (merged.length) {
      commentsList = el('div', { className: 'rk-modal-comments' });
      for (const c of merged) appendCommentRow(commentsList, c);
      body.appendChild(commentsList);
    }

    const leftActs = el('div', { className: 'rk-actions-left' });
    const rightActs = el('div', { className: 'rk-actions-right' });
    if (!isActionHidden('like')) {
      const likeDock = makeIconAct('notifications', 'Like', () => grid?.triggerPostAction?.(item, 'like', likeDock), item.likes || '', item.liked ? 'rk-act-liked' : '');
      leftActs.appendChild(likeDock);
    }
    const commentInput = el('input', {
      type: 'text',
      className: 'rk-comment-input',
      placeholder: 'Add a comment…',
      'aria-label': 'Add a comment',
    });
    let commentDock = null;
    if (!isActionHidden('comment')) {
      commentDock = makeIconAct('messages', 'Comment', () => commentInput.focus(), item.comments || '');
      leftActs.appendChild(commentDock);
    }
    if (!isActionHidden('share')) {
      leftActs.appendChild(makeIconAct('share', 'Share', (b) => grid?.triggerPostAction?.(item, 'share', b), item.shares || ''));
    }
    if (!isActionHidden('repost') && item.hasRepost) {
      leftActs.appendChild(makeIconAct('repost', 'Repost', (b) => grid?.triggerPostAction?.(item, 'repost', b), item.reposts || ''));
    }
    if (!isActionHidden('save')) {
      const saveDock = makeIconAct('saved', 'Save post', () => grid?.triggerPostAction?.(item, 'save', saveDock), '', item.saved ? 'rk-act-saved' : '');
      rightActs.appendChild(saveDock);
    }
    rightActs.appendChild(makeIconAct('download', `${tr('menu.save', 'Save')} (${formatShortcut('{mod}S')})`, downloadCurrent));

    const sendBtn = el('button', { type: 'submit', className: 'rk-btn rk-btn-primary' }, 'Post');
    let sending = false;
    const form = el('form', {
      className: 'rk-comment-form',
      onsubmit: (e) => {
        e.preventDefault();
        if (sending || !grid?.submitInlineComment) return;
        const val = commentInput.value.trim();
        if (!val) return;
        sending = true;
        sendBtn.disabled = true;
        grid.submitInlineComment(item, val, (ok) => {
          sending = false;
          sendBtn.disabled = false;
          if (!ok) {
            toast('Could not post inline comment; open post detail page', 'error');
            return;
          }
          const entry = { author: grid.myName() || 'You', text: val, time: 'just now' };
          item.localComments = Array.isArray(item.localComments) ? item.localComments : [];
          item.localComments.push(entry);
          if (item.localComments.length > 10) item.localComments.shift();
          if (!commentsList) {
            commentsList = el('div', { className: 'rk-modal-comments' });
            body.appendChild(commentsList);
          }
          appendCommentRow(commentsList, entry);
          commentInput.value = '';
          body.scrollTop = body.scrollHeight;
          grid.saveSnapshot?.();
          toast('Comment posted', 'success');
        });
      },
    }, commentInput, sendBtn);

    const sub = el('div', { className: 'rk-modal-sublink' },
      el('span', '', `${currentIndex + 1} / ${list.length}`),
    );
    if (item.link) {
      sub.appendChild(el('button', {
        type: 'button',
        className: 'rk-tab rk-tab-active',
        onclick: () => {
          hide();
          grid?.go?.(item.link);
        },
      }, 'Open post'));
    }

    const foot = el('div', { className: 'rk-modal-foot' },
      el('div', { className: 'rk-modal-actions-bar' }, leftActs, rightActs),
      form,
      sub,
    );

    const card = el('div', { className: 'rk-modal-post' },
      mediaBox,
      el('div', { className: 'rk-modal-side' }, head, body, foot),
    );
    viewerEl = el('div', {
      className: 'rk-viewer',
      'data-rk-ui': 'viewer',
      role: 'dialog',
      'aria-modal': 'true',
      onclick: (e) => { if (e.target === viewerEl) hide(); },
    }, card);

    registerOwnedRoot(viewerEl);
    (document.body || document.documentElement).appendChild(viewerEl);
    if (focusComment) setTimeout(() => commentInput.focus(), 40);
  };

  const showAvatar = (url, username = '') => {
    if (!url) return;
    injectStyle('viewer', VIEWER_CSS);
    hide();
    isAvatarMode = true;
    currentItem = {
      url,
      videoUrl: null,
      code: username ? `avatar-${username}` : 'avatar',
      isVideo: false,
      info: { author: username },
    };

    let scale = 1;
    let tx = 0;
    let ty = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    const img = el('img', { src: url, alt: username ? `@${username}` : 'Profile image' });
    const zoomLbl = el('span', { className: 'rk-time' }, '100%');
    const applyTransform = () => {
      img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      zoomLbl.textContent = `${Math.round(scale * 100)}%`;
    };

    const frame = el('div', {
      className: 'rk-avatar-frame',
      onwheel: (e) => {
        e.preventDefault();
        scale = Math.max(1, Math.min(4, scale + (e.deltaY < 0 ? 0.2 : -0.2)));
        if (scale === 1) { tx = 0; ty = 0; }
        applyTransform();
      },
      onpointerdown: (e) => {
        if (scale <= 1) return;
        dragging = true;
        startX = e.clientX - tx;
        startY = e.clientY - ty;
        frame.style.cursor = 'grabbing';
      },
      onpointermove: (e) => {
        if (!dragging) return;
        tx = e.clientX - startX;
        ty = e.clientY - startY;
        applyTransform();
      },
      onpointerup: () => {
        dragging = false;
        frame.style.cursor = 'grab';
      },
    }, img);

    const toolbar = el('div', { className: 'rk-zoom-toolbar' },
      el('button', { type: 'button', className: 'rk-act', title: 'Zoom out', onclick: () => { scale = Math.max(1, scale - 0.25); if (scale === 1) { tx = 0; ty = 0; } applyTransform(); } }, icon('minus', 15)),
      zoomLbl,
      el('button', { type: 'button', className: 'rk-act', title: 'Zoom in', onclick: () => { scale = Math.min(4, scale + 0.25); applyTransform(); } }, icon('plus', 15)),
      el('button', { type: 'button', className: 'rk-act', title: `${tr('menu.save', 'Save')} (${formatShortcut('{mod}S')})`, onclick: downloadCurrent }, icon('download', 15)),
      el('button', { type: 'button', className: 'rk-act', title: 'Close (Esc)', onclick: hide }, icon('close', 15)),
    );

    viewerEl = el('div', {
      className: 'rk-viewer',
      'data-rk-ui': 'viewer',
      role: 'dialog',
      'aria-modal': 'true',
      onclick: (e) => { if (e.target === viewerEl) hide(); },
    }, el('div', { className: 'rk-avatar-stage' }, frame, toolbar));

    registerOwnedRoot(viewerEl);
    (document.body || document.documentElement).appendChild(viewerEl);
  };

  addEventListener('keydown', (e) => {
    if (!viewerEl) return;
    const tag = document.activeElement?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.key !== 'Escape') return;
    const isMac = RocketCore.platformInfo?.os === 'macos';
    const modPressed = isMac ? (e.metaKey && !e.ctrlKey) : (e.ctrlKey && !e.metaKey);

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      hide();
    } else if (modPressed && e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      downloadCurrent();
    } else if (!isAvatarMode && e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      show(currentIndex - 1);
    } else if (!isAvatarMode && e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      show(currentIndex + 1);
    }
  }, true);

  RocketCore.modules.viewer = {
    show,
    showAvatar,
    hide,
    save: downloadCurrent,
    isOpen: () => !!viewerEl,
  };
};
