{
  // DM Stealth Pill & Inline Retained-Message Notification Cards.
  // Active on /direct/* routes or inside the dedicated DM drawer window.
  const DM_STEALTH_CSS = `
.rk-dm-pill {
  position: fixed;
  left: 16px;
  bottom: 16px;
  z-index: 2147483645;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 248px;
  max-width: min(320px, calc(100vw - 32px));
  padding: 10px 12px;
  border-radius: var(--rk-radius-popover, 18px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.92));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 18px 48px rgba(0, 0, 0, 0.55));
  backdrop-filter: var(--rk-blur, blur(26px) saturate(180%));
  -webkit-backdrop-filter: var(--rk-blur, blur(26px) saturate(180%));
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(12px * var(--rk-scale, 1));
  line-height: 1.35;
}
.rk-dm-pill.rk-dm-collapsed {
  min-width: auto;
  padding: 6px 10px;
}
.rk-dm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.rk-dm-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--rk-accent, #F99131);
  white-space: nowrap;
}
.rk-dm-collapse-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--rk-muted, #9aa2b1);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 8px;
  font: inherit;
}
.rk-dm-collapse-btn:hover {
  color: var(--rk-ink, #fff);
  background: rgba(255, 255, 255, 0.08);
}
.rk-dm-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.rk-dm-chip {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.16));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.rk-dm-chip:hover:not(:disabled) {
  border-color: var(--rk-accent, #F99131);
}
.rk-dm-chip:disabled {
  opacity: 0.45;
  cursor: default;
}
.rk-dm-chip.rk-dm-active {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.2));
  border-color: var(--rk-accent, #F99131);
  color: var(--rk-accent, #F99131);
}
.rk-dm-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
  font-size: calc(11px * var(--rk-scale, 1));
  color: var(--rk-muted, #9aa2b1);
}
.rk-dm-link {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--rk-accent, #F99131);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.rk-dm-retained-stack {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483646;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(320px, calc(100vw - 32px));
  pointer-events: none;
}
.rk-dm-retained-card {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 12px;
  border-radius: var(--rk-radius-card, 14px);
  border: 1px solid var(--rk-accent, #F99131);
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  color: var(--rk-ink, #f3f5f8);
  box-shadow: var(--rk-shadow, 0 18px 48px rgba(0, 0, 0, 0.6));
  backdrop-filter: var(--rk-blur, blur(26px));
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  font-size: calc(12px * var(--rk-scale, 1));
}
.rk-dm-retained-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.rk-dm-retained-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: calc(11px * var(--rk-scale, 1));
  font-weight: 600;
  color: var(--rk-accent, #F99131);
}
.rk-dm-retained-body {
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--rk-ink, #f3f5f8);
  max-height: 96px;
  overflow: auto;
}
.rk-dm-retained-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: calc(11px * var(--rk-scale, 1));
  color: var(--rk-muted, #9aa2b1);
}
`.trim();

  const RE_DM_USERNAME = /^[\w.]{1,30}$/;
  const MAX_RETAINED_CARDS = 3;

  let pillEl = null;
  let retainedStackEl = null;
  let collapsed = false;
  let retainedListenerAttached = false;
  let pollTimer = 0;
  let lastRenderKey = '';

  const tr = (key, fallback) => {
    try {
      const val = settingsSync.t(key);
      return val && val !== key ? val : fallback;
    } catch {
      return fallback;
    }
  };

  const isDmRouteActive = () => {
    if (WINDOW_KIND === 'dm') return true;
    const p = location?.pathname || '';
    return p === '/direct' || p.startsWith('/direct/');
  };

  const getThreadKey = () => {
    const m = /^\/direct\/t\/([^/?#]+)/i.exec(location?.pathname || '');
    return m ? m[1] : '';
  };

  const extractThreadUsername = () => {
    try {
      const header = document.querySelector('main header') || document.querySelector('header');
      if (header) {
        const links = header.querySelectorAll('a[href]');
        for (let i = 0; i < links.length; i += 1) {
          const href = links[i].getAttribute('href') || '';
          const m = /^\/([\w.]{1,30})\/?$/.exec(href);
          if (m) {
            const candidate = m[1].toLowerCase();
            if (!RESERVED || !RESERVED.has(candidate)) return candidate;
          }
        }
        const heading = header.querySelector('h2') || header.querySelector('h1');
        const txt = (heading?.textContent || '').trim().replace(/^@/, '');
        if (RE_DM_USERNAME.test(txt) && (!RESERVED || !RESERVED.has(txt.toLowerCase()))) {
          return txt.toLowerCase();
        }
      }
    } catch {
      // Ignore DOM lookup errors.
    }
    return '';
  };

  const getState = () => {
    const stealthHook = window.__RocketStealth;
    const persisted = settingsSync.get()?.profile?.stealth || {};
    const effective = stealthHook?.getEffectiveDmStealth?.() || {
      dmHideSeen: !!persisted.dmHideSeen,
      dmHideTyping: !!persisted.dmHideTyping,
      dmRetainDeleted: !!persisted.dmRetainDeleted,
      dmExclude: Array.isArray(persisted.dmExclude) ? persisted.dmExclude : [],
    };
    const overrides = stealthHook?.getDmSessionOverrides?.() || { dmHideSeen: null, dmHideTyping: null };
    const threadUser = extractThreadUsername();
    const threadKey = getThreadKey();
    if (threadKey && threadUser && typeof stealthHook?.registerDmThreadUser === 'function') {
      stealthHook.registerDmThreadUser(threadKey, threadUser);
    }
    const excludeList = effective.dmExclude.map((u) => String(u).toLowerCase());
    const isExcluded = !!threadUser && excludeList.includes(threadUser);
    const hasOverride = (overrides.dmHideSeen !== null && overrides.dmHideSeen !== !!persisted.dmHideSeen)
      || (overrides.dmHideTyping !== null && overrides.dmHideTyping !== !!persisted.dmHideTyping);

    return {
      ...effective,
      threadUser,
      threadKey,
      isExcluded,
      hasOverride,
    };
  };

  const openPrivacySettings = () => {
    ipc.invoke('open_utility_window', {
      kind: 'settings',
      section: 'privacy',
      accountId: ACCOUNT_ID,
    });
  };

  const openRetainedWindow = () => {
    ipc.invoke('open_utility_window', {
      kind: 'retained-dms',
      section: 'retained-dms',
      accountId: ACCOUNT_ID,
    });
  };

  const ensureRetainedStack = () => {
    if (retainedStackEl) return retainedStackEl;
    const parent = document.body || document.documentElement;
    if (!parent) return null;
    retainedStackEl = el('div', {
      className: 'rk-dm-retained-stack',
      'data-rk-ui': 'dm-retained-stack',
      role: 'region',
      'aria-label': 'Retained unsent messages',
    });
    registerOwnedRoot(retainedStackEl);
    parent.appendChild(retainedStackEl);
    return retainedStackEl;
  };

  const renderRetainedCard = (detail) => {
    if (!isDmRouteActive() || !detail) return;
    if (typeof RocketCore.isAuthPage === 'function' && RocketCore.isAuthPage()) return;
    injectStyle('dm-stealth', DM_STEALTH_CSS);
    const stack = ensureRetainedStack();
    if (!stack) return;

    const sender = detail.sender ? `@${String(detail.sender).replace(/^@/, '')}` : 'Unknown';
    const text = detail.text ? String(detail.text) : (Array.isArray(detail.mediaUrls) && detail.mediaUrls.length ? '[Media attachment]' : '');
    const tsLabel = detail.originalTs
      ? (typeof RocketCore.formatDate === 'function'
        ? RocketCore.formatDate(detail.originalTs, 'relative', settingsSync.getLang?.() || 'en')
        : '')
      : '';

    const dismissBtn = el('button', {
      type: 'button',
      className: 'rk-dm-collapse-btn',
      'aria-label': 'Dismiss',
      onclick: () => card.remove(),
    }, '×');

    const card = el('div', {
      className: 'rk-dm-retained-card',
      'data-rk-ui': 'dm-retained-card',
      role: 'status',
    },
      el('div', { className: 'rk-dm-retained-top' },
        el('span', { className: 'rk-dm-retained-badge' }, icon('rocket', 12), 'Unsent · kept locally'),
        dismissBtn,
      ),
      el('div', { className: 'rk-dm-retained-body', textContent: text }),
      el('div', { className: 'rk-dm-retained-meta' },
        el('span', { textContent: tsLabel ? `${sender} · ${tsLabel}` : sender }),
        el('button', {
          type: 'button',
          className: 'rk-dm-link',
          onclick: openRetainedWindow,
        }, tr('dm.view_retained', 'View retained')),
      ),
    );

    stack.appendChild(card);
    while (stack.children && stack.children.length > MAX_RETAINED_CARDS) {
      stack.children[0].remove();
    }
  };

  const renderPill = (force = false) => {
    const state = getState();
    const key = JSON.stringify([
      collapsed,
      state.dmHideSeen,
      state.dmHideTyping,
      state.dmRetainDeleted,
      state.threadUser,
      state.isExcluded,
      state.hasOverride,
    ]);
    if (!force && pillEl && key === lastRenderKey) return;
    lastRenderKey = key;

    injectStyle('dm-stealth', DM_STEALTH_CSS);
    const parent = document.body || document.documentElement;
    if (!parent) return;

    if (pillEl) {
      unregisterOwnedRoot(pillEl);
      pillEl.remove();
      pillEl = null;
    }

    const head = el('div', { className: 'rk-dm-head' },
      el('span', { className: 'rk-dm-title' }, icon('rocket', 14), 'DM Stealth'),
      el('button', {
        type: 'button',
        className: 'rk-dm-collapse-btn',
        'aria-label': collapsed ? 'Expand DM Stealth' : 'Collapse DM Stealth',
        onclick: () => {
          collapsed = !collapsed;
          renderPill(true);
        },
      }, collapsed ? '+' : '−'),
    );

    const children = [head];

    if (!collapsed) {
      const hideSeenBtn = el('button', {
        type: 'button',
        className: state.dmHideSeen ? 'rk-dm-chip rk-dm-active' : 'rk-dm-chip',
        'aria-pressed': state.dmHideSeen ? 'true' : 'false',
        title: 'Session override. Use Settings → Privacy to save permanently.',
        onclick: () => {
          window.__RocketStealth?.setDmSessionOverride?.({ dmHideSeen: !state.dmHideSeen });
          renderPill(true);
          toast(!state.dmHideSeen ? 'Hide seen ON (this session)' : 'Hide seen OFF (this session)', 'info');
        },
      }, state.dmHideSeen ? 'Seen hidden' : 'Hide seen');

      const hideTypingBtn = el('button', {
        type: 'button',
        className: state.dmHideTyping ? 'rk-dm-chip rk-dm-active' : 'rk-dm-chip',
        'aria-pressed': state.dmHideTyping ? 'true' : 'false',
        title: 'Session override. Use Settings → Privacy to save permanently.',
        onclick: () => {
          window.__RocketStealth?.setDmSessionOverride?.({ dmHideTyping: !state.dmHideTyping });
          renderPill(true);
          toast(!state.dmHideTyping ? 'Hide typing ON (this session)' : 'Hide typing OFF (this session)', 'info');
        },
      }, state.dmHideTyping ? 'Typing hidden' : 'Hide typing');

      const markSeenBtn = el('button', {
        type: 'button',
        className: 'rk-dm-chip',
        title: 'Allow the next seen receipt for this thread to be sent once.',
        onclick: () => {
          if (typeof window.__RocketAllowOnceSeen === 'function') {
            window.__RocketAllowOnceSeen(state.threadKey || state.threadUser || '*');
          }
          toast(tr('toast.marked_seen', 'Marked as seen for next request'), 'success');
        },
      }, icon('check', 12), 'Mark as seen');

      const excludeBtn = el('button', {
        type: 'button',
        className: state.isExcluded ? 'rk-dm-chip rk-dm-active' : 'rk-dm-chip',
        disabled: !state.threadUser,
        title: state.threadUser
          ? `Toggle DM stealth exclusion for @${state.threadUser}`
          : 'Open a direct thread with a username to exclude',
        onclick: () => {
          if (!state.threadUser) return;
          ipc.invoke('update_profile_quick', {
            accountId: ACCOUNT_ID,
            patch: { toggleDmExclude: state.threadUser },
          }).then(() => {
            settingsSync.load?.();
            toast(
              state.isExcluded
                ? `@${state.threadUser} included in DM stealth`
                : `@${state.threadUser} excluded from DM stealth`,
              'success',
            );
          }).catch(() => {
            toast('Could not update DM exclude list', 'error');
          });
        },
      }, state.isExcluded ? `Excluded @${state.threadUser}` : (state.threadUser ? `Exclude @${state.threadUser}` : 'Exclude user'));

      const retainedBtn = el('button', {
        type: 'button',
        className: 'rk-dm-chip',
        onclick: openRetainedWindow,
      }, 'Retained DMs');

      const grid = el('div', { className: 'rk-dm-grid' },
        hideSeenBtn,
        hideTypingBtn,
        markSeenBtn,
        excludeBtn,
        retainedBtn,
      );

      const foot = el('div', { className: 'rk-dm-foot' },
        el('button', {
          type: 'button',
          className: 'rk-dm-link',
          onclick: openPrivacySettings,
        }, state.dmRetainDeleted ? 'Retain deleted: On' : 'Retain deleted: Off'),
        el('button', {
          type: 'button',
          className: 'rk-dm-link',
          onclick: openPrivacySettings,
        }, state.hasOverride ? 'Save defaults →' : 'Settings →'),
      );

      children.push(grid, foot);
    }

    pillEl = el('aside', {
      className: collapsed ? 'rk-dm-pill rk-dm-collapsed' : 'rk-dm-pill',
      'data-rk-ui': 'dm-stealth',
      'aria-label': 'Rocket DM Stealth controls',
    }, children);

    registerOwnedRoot(pillEl);
    parent.appendChild(pillEl);
  };

  const unmount = () => {
    if (pillEl) {
      unregisterOwnedRoot(pillEl);
      pillEl.remove();
      pillEl = null;
      lastRenderKey = '';
    }
    if (retainedStackEl) {
      unregisterOwnedRoot(retainedStackEl);
      retainedStackEl.remove();
      retainedStackEl = null;
    }
  };

  const sync = () => {
    if (typeof RocketCore.isAuthPage === 'function' && RocketCore.isAuthPage()) {
      unmount();
      return;
    }
    if (!isDmRouteActive()) {
      unmount();
      return;
    }
    renderPill(false);
  };

  if (!retainedListenerAttached && typeof window.addEventListener === 'function') {
    retainedListenerAttached = true;
    window.addEventListener('rocket:dm-retained', (evt) => {
      try {
        renderRetainedCard(evt && evt.detail ? evt.detail : null);
      } catch {
        // Never break host page.
      }
    });
    window.addEventListener('popstate', sync);
  }

  settingsSync.onChange(() => sync());

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', sync, { once: true });
    } else {
      sync();
    }
  }

  if (typeof setInterval === 'function' && !pollTimer) {
    pollTimer = setInterval(() => {
      if (isDmRouteActive() || pillEl) sync();
    }, 1000);
    if (pollTimer && typeof pollTimer.unref === 'function') {
      pollTimer.unref();
    }
  }

  RocketCore.modules.dmStealth = {
    sync,
    extractThreadUsername,
    getState,
    renderRetainedCard,
    unmount,
  };
};
