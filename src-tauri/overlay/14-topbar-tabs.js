{
  // Floating Liquid Glass Top Bar (.rk-bar), Customizable Tab Bar, Home Feed Filter, Accounts Switcher
  const TOPBAR_CSS = `
.rk-shell {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2147483644;
  padding: 10px 14px 6px;
  pointer-events: none;
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  color: var(--rk-ink, #f3f5f8);
}
.rk-shell *, .rk-shell *::before, .rk-shell *::after {
  box-sizing: border-box;
}
.rk-bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 1600px;
  margin: 0 auto;
  min-height: 50px;
  padding: 5px 8px;
  overflow-x: auto;
  scrollbar-width: none;
  border-radius: 16px;
  background: var(--rk-glass, rgba(20, 22, 28, 0.78));
  backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  -webkit-backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 18px 55px rgba(0, 0, 0, 0.45));
}
.rk-bar::-webkit-scrollbar {
  display: none;
}
.rk-shell.rk-story-mode .rk-bar {
  max-width: fit-content;
  margin: 0 auto 0 14px;
}
.rk-shell.rk-page-mode .rk-grid-only {
  display: none !important;
}
.rk-group {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.rk-capsule {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
  padding: 3px;
  border-radius: 12px;
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
}
.rk-tbtn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: none;
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--rk-ink-2, #c5cbd6);
  font: inherit;
  font-size: calc(12.5px * var(--rk-scale, 1));
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms var(--rk-ease, ease), color 120ms var(--rk-ease, ease);
}
.rk-tbtn:hover {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.16));
  color: var(--rk-ink, #fff);
}
.rk-tbtn.rk-icon-only {
  width: 32px;
  padding: 0;
}
.rk-tbtn.rk-rocket-btn {
  color: var(--rk-accent, #F99131);
  font-weight: 600;
}
.rk-tbtn.rk-nav-active {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.2));
  color: var(--rk-accent, #F99131);
  border-color: rgba(249, 145, 49, 0.3);
}
.rk-tbtn.rk-seg {
  height: 28px;
  padding: 0 10px;
  font-size: calc(12px * var(--rk-scale, 1));
  color: var(--rk-muted, #8e95a2);
}
.rk-tbtn.rk-seg.rk-on {
  background: var(--rk-accent, #F99131);
  color: #0f0f12;
  font-weight: 600;
}
.rk-tbtn.rk-btn-paused {
  background: rgba(255, 107, 122, 0.18);
  border-color: var(--rk-danger, #ff6b7a);
  color: var(--rk-danger, #ff6b7a);
}
.rk-tbtn.rk-btn-create {
  color: var(--rk-accent, #F99131);
}
.rk-divider {
  width: 1px;
  height: 18px;
  background: var(--rk-line, rgba(255, 255, 255, 0.14));
  margin: 0 3px;
}
.rk-count {
  font-size: calc(12px * var(--rk-scale, 1));
  font-weight: 500;
  color: var(--rk-muted, #8e95a2);
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 8px;
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.12));
  white-space: nowrap;
}
.rk-feed-select {
  appearance: none;
  height: 30px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--rk-line, rgba(255, 255, 255, 0.14));
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
  color: var(--rk-ink, #f3f5f8);
  font: inherit;
  font-size: calc(12px * var(--rk-scale, 1));
  font-weight: 500;
  cursor: pointer;
  outline: none;
}
.rk-feed-select:focus {
  border-color: var(--rk-accent, #F99131);
}
.rk-search-pop {
  position: fixed;
  top: 70px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  width: min(420px, calc(100vw - 32px));
  padding: 12px;
  border-radius: var(--rk-radius-popover, 22px);
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.55));
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
}
.rk-search-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.06));
}
.rk-stab {
  appearance: none;
  height: 28px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--rk-muted, #8e95a2);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.rk-stab-on {
  background: var(--rk-accent, #F99131);
  color: #0f0f12;
  font-weight: 600;
}
.rk-acct-pop {
  position: fixed;
  top: 68px;
  z-index: 2147483647;
  width: 276px;
  max-width: calc(100vw - 24px);
  padding: 8px;
  border-radius: var(--rk-radius-popover, 22px);
  background: var(--rk-glass-strong, rgba(20, 22, 28, 0.94));
  backdrop-filter: var(--rk-blur, blur(28px) saturate(180%));
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.2));
  box-shadow: var(--rk-shadow, 0 22px 60px rgba(0, 0, 0, 0.55));
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-family: var(--rk-active-font, var(--rk-font-sans, sans-serif));
  color: var(--rk-ink, #f3f5f8);
}
.rk-acct-head {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--rk-muted, #8e95a2);
  padding: 6px 10px 4px;
}
.rk-acct-row {
  appearance: none;
  width: 100%;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--rk-ink, #f3f5f8);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  font: inherit;
}
.rk-acct-row:hover {
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
}
.rk-acct-row-on {
  background: var(--rk-accent-soft, rgba(249, 145, 49, 0.18));
  border-color: rgba(249, 145, 49, 0.35);
}
.rk-acct-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--rk-surface-raised, rgba(255, 255, 255, 0.08));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex: none;
}
.rk-acct-row-on .rk-acct-avatar {
  background: var(--rk-accent, #F99131);
  color: #0f0f12;
}
`.trim();

  let shellEl = null;
  let barEl = null;
  let navEl = null;
  let countEl = null;
  let pauseBtn = null;
  let toggleBtn = null;
  let feedSelect = null;
  let acctBtn = null;
  let searchPop = null;
  let searchOutside = null;
  let acctPop = null;
  let acctOutside = null;
  let accountsState = { current: ACCOUNT_ID, max: 9, items: [] };
  let reportedUser = '';
  let lastTabSignature = '';
  let accountsUnsub = null;

  const tr = (key, fallback, vars) => {
    const val = settingsSync.t(key, vars);
    return val && val !== key ? val : fallback;
  };

  const closeSearchPop = () => {
    if (searchOutside) {
      removeEventListener('mousedown', searchOutside, true);
      searchOutside = null;
    }
    if (searchPop) {
      unregisterOwnedRoot(searchPop);
      searchPop.remove();
      searchPop = null;
    }
  };

  const closeAcctPop = () => {
    if (acctOutside) {
      removeEventListener('mousedown', acctOutside, true);
      acctOutside = null;
    }
    if (acctPop) {
      unregisterOwnedRoot(acctPop);
      acctPop.remove();
      acctPop = null;
      acctBtn?.setAttribute('aria-expanded', 'false');
    }
  };

  const closePopovers = () => {
    closeSearchPop();
    closeAcctPop();
    RocketCore.modules.menus?.closeMenu?.();
  };

  const reportAccountName = (name) => {
    if (!name || name === reportedUser || !RE_VALID_USER.test(name)) return;
    reportedUser = name;
    if (ipc.hasTauri()) {
      ipc.invoke('set_account_username', { accountId: ACCOUNT_ID, username: name }).catch(() => {});
    }
  };

  const setAccounts = (data) => {
    if (!data || typeof data !== 'object') return;
    accountsState = {
      current: Number(data.current) || ACCOUNT_ID,
      max: Number(data.max) || 9,
      items: Array.isArray(data.items) ? data.items : [],
    };
    if (acctPop) renderAcctPop();
  };

  const refreshAccounts = () => {
    if (!ipc.hasTauri()) return;
    ipc.invoke('account_action', { action: 'list', id: null, source: ACCOUNT_ID })
      .then((res) => { if (res) setAccounts(res); })
      .catch(() => {});
  };

  const renderAcctPop = () => {
    if (!acctPop) return;
    acctPop.replaceChildren();
    acctPop.appendChild(el('div', { className: 'rk-acct-head' }, tr('app.menu_accounts', 'Accounts')));
    const me = RocketCore.modules.grid?.myName?.() || '';
    const list = accountsState.items.length
      ? accountsState.items
      : [{ id: ACCOUNT_ID, username: me }];

    for (let i = 0; i < list.length; i += 1) {
      const acc = list[i];
      const active = Number(acc.id) === Number(accountsState.current || ACCOUNT_ID);
      const avText = acc.username ? acc.username.slice(0, 1).toUpperCase() : String(acc.id);
      const row = el('button', {
        type: 'button',
        className: active ? 'rk-acct-row rk-acct-row-on' : 'rk-acct-row',
        role: 'menuitemradio',
        'aria-checked': String(active),
        onclick: (e) => {
          e.stopPropagation();
          closeAcctPop();
          if (!active && ipc.hasTauri()) {
            ipc.invoke('account_action', { action: 'switch', id: Number(acc.id), source: ACCOUNT_ID })
              .catch(() => toast('Failed to switch account', 'error'));
          }
        },
      },
        el('span', { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: '0' } },
          el('span', { className: 'rk-acct-avatar' }, avText),
          el('span', { style: { display: 'flex', flexDirection: 'column', minWidth: '0' } },
            el('strong', { style: { fontSize: '12.5px' } }, tr('app.account_n', `Account ${acc.id}`, { n: acc.id })),
            el('span', { style: { fontSize: '11px', color: 'var(--rk-muted)' } }, acc.username ? `@${acc.username}` : 'Instagram'),
          ),
        ),
        el('span', { style: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--rk-muted)' } },
          formatShortcut(`{mod}${acc.id}`),
          active ? icon('check', 14, 2.2) : null,
        ),
      );
      acctPop.appendChild(row);
    }

    acctPop.appendChild(el('div', { className: 'rk-menu-divider' }));
    const atMax = list.length >= (accountsState.max || 9);
    const addBtn = el('button', {
      type: 'button',
      className: 'rk-acct-row',
      disabled: atMax,
      onclick: (e) => {
        e.stopPropagation();
        closeAcctPop();
        if (ipc.hasTauri()) {
          ipc.invoke('account_action', { action: 'add', id: null, source: ACCOUNT_ID }).catch(() => {});
        }
      },
    },
      el('span', { style: { display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--rk-accent)' } },
        icon('plus', 15),
        tr('app.add_account', 'Add account'),
      ),
    );
    acctPop.appendChild(addBtn);
  };

  const openAcctPop = () => {
    if (acctPop) { closeAcctPop(); return; }
    closePopovers();
    refreshAccounts();
    acctPop = el('div', {
      className: 'rk-acct-pop',
      'data-rk-ui': 'accounts-pop',
      role: 'menu',
      'aria-label': tr('app.menu_accounts', 'Accounts'),
    });
    renderAcctPop();
    registerOwnedRoot(acctPop);
    document.body.appendChild(acctPop);
    if (acctBtn) {
      acctBtn.setAttribute('aria-expanded', 'true');
      const r = acctBtn.getBoundingClientRect();
      const left = Math.min(Math.max(12, r.right - 276), Math.max(12, innerWidth - 288));
      acctPop.style.left = `${left}px`;
      acctPop.style.top = `${Math.max(62, r.bottom + 8)}px`;
    }
    acctOutside = (e) => {
      if (acctPop && !acctPop.contains(e.target) && !acctBtn?.contains(e.target)) closeAcctPop();
    };
    setTimeout(() => { if (acctOutside) addEventListener('mousedown', acctOutside, true); }, 0);
  };

  const openSearchPop = () => {
    if (searchPop) { closeSearchPop(); return; }
    closePopovers();
    const grid = RocketCore.modules.grid;
    let tab = 'all';
    const input = el('input', {
      type: 'search',
      className: 'rk-search-input',
      placeholder: tr('app.search_placeholder', 'Search @user, #tag…'),
      'aria-label': tr('app.search_placeholder', 'Search'),
    });
    const form = el('form', {
      className: 'rk-search-form',
      style: { maxWidth: 'none' },
      onsubmit: (e) => {
        e.preventDefault();
        const raw = input.value.trim();
        closeSearchPop();
        try { sessionStorage.setItem('gridview-off', ''); } catch {}
        if (tab === 'places') grid?.go?.('/explore/locations/');
        else if (!raw) grid?.go?.('/explore/');
        else if (tab === 'tags' || raw.startsWith('#')) grid?.go?.(`/explore/tags/${encodeURIComponent(raw.replace(/^#/, ''))}/`);
        else grid?.go?.(`/${encodeURIComponent(raw.replace(/^@/, ''))}/`);
      },
    },
      el('div', { className: 'rk-search-box' }, icon('explore', 15), input),
      el('button', { type: 'submit', className: 'rk-btn rk-btn-primary' }, 'Go'),
    );

    const tabBtns = [];
    const tabRow = el('div', { className: 'rk-search-tabs' });
    const defs = [['all', 'All'], ['people', 'People'], ['tags', 'Tags'], ['places', tr('tab.places', 'Places')]];
    for (const [id, lbl] of defs) {
      const b = el('button', {
        type: 'button',
        className: `rk-stab ${id === tab ? 'rk-stab-on' : ''}`,
        onclick: () => {
          tab = id;
          for (const [tid, node] of tabBtns) node.classList.toggle('rk-stab-on', tid === id);
          input.focus();
        },
      }, lbl);
      tabBtns.push([id, b]);
      tabRow.appendChild(b);
    }

    searchPop = el('div', {
      className: 'rk-search-pop',
      'data-rk-ui': 'search-pop',
    }, form, tabRow);
    registerOwnedRoot(searchPop);
    document.body.appendChild(searchPop);
    input.focus();

    searchOutside = (e) => {
      if (searchPop && !searchPop.contains(e.target) && !navEl?.contains(e.target)) closeSearchPop();
    };
    setTimeout(() => { if (searchOutside) addEventListener('mousedown', searchOutside, true); }, 0);
  };

  const makeBtn = ({ iconName, label, title, cls = '', onclick }) => el('button', {
    type: 'button',
    className: `rk-tbtn ${cls}`.trim(),
    title,
    'aria-label': title,
    onclick: (e) => {
      e.stopPropagation();
      onclick(e);
    },
  },
    iconName ? icon(iconName, 16) : null,
    label ? el('span', '', label) : null,
  );

  const buildNavItems = () => {
    if (!navEl) return;
    const grid = RocketCore.modules.grid;
    const cfg = sanitizeTabBar(settingsSync.get()?.profile?.tabBar);
    const sig = `${settingsSync.getLang()}:${cfg.visible.join(',')}`;
    if (sig === lastTabSignature && navEl.childNodes.length) {
      syncActiveNav();
      return;
    }
    lastTabSignature = sig;
    navEl.replaceChildren();

    const defs = {
      home: { icon: 'home', title: tr('tab.home', 'Home'), action: () => { closePopovers(); try { sessionStorage.setItem('gridview-off', ''); } catch {} grid?.go?.('/'); } },
      explore: { icon: 'explore', title: tr('tab.explore', 'Explore'), action: openSearchPop },
      reels: { icon: 'reels', title: tr('tab.reels', 'Reels'), action: () => grid?.go?.('/reels/') },
      messages: { icon: 'messages', title: tr('tab.messages', 'Messages'), action: () => grid?.openMessages?.() },
      notifications: { icon: 'notifications', title: tr('tab.notifications', 'Notifications'), action: () => grid?.go?.('/notifications/') },
      saved: { icon: 'saved', title: tr('tab.saved', 'Saved'), action: () => grid?.goMine?.('saved/') },
      places: { icon: 'places', title: tr('tab.places', 'Places'), action: () => grid?.go?.('/explore/locations/') },
      profile: { icon: 'profile', title: tr('tab.profile', 'Profile'), action: () => grid?.goMine?.('') },
    };

    for (let i = 0; i < cfg.visible.length; i += 1) {
      const id = cfg.visible[i];
      const def = defs[id];
      if (!def) continue;
      const b = makeBtn({ iconName: def.icon, title: def.title, cls: 'rk-icon-only', onclick: def.action });
      b.dataset.rkNav = id;
      navEl.appendChild(b);
    }

    // Pinned items (NEVER hideable or reorderable): accounts switcher + create post
    navEl.appendChild(el('span', { className: 'rk-divider' }));
    acctBtn = makeBtn({
      iconName: 'chevronDown',
      title: tr('tab.accounts', 'Accounts'),
      cls: 'rk-icon-only',
      onclick: openAcctPop,
    });
    acctBtn.dataset.rkNav = 'accounts';
    acctBtn.setAttribute('aria-haspopup', 'menu');
    acctBtn.setAttribute('aria-expanded', 'false');
    navEl.appendChild(acctBtn);

    const createBtn = makeBtn({
      iconName: 'create',
      title: tr('tab.create', 'Create'),
      cls: 'rk-icon-only rk-btn-create',
      onclick: () => grid?.createPost?.(),
    });
    createBtn.dataset.rkNav = 'create';
    navEl.appendChild(createBtn);

    syncActiveNav();
  };

  const syncActiveNav = () => {
    if (!navEl) return;
    const p = location.pathname;
    const prof = RocketCore.profilePathMatch(p);
    const me = RocketCore.modules.grid?.myName?.() || '';
    const activeMap = {
      home: p === '/',
      explore: p === '/explore/' || p === '/explore' || p.startsWith('/explore/tags'),
      reels: p.startsWith('/reels'),
      messages: p.startsWith('/direct'),
      notifications: p.startsWith('/notifications'),
      saved: !!(prof && prof.tab === 'saved'),
      places: p.startsWith('/explore/locations'),
      profile: !!(prof && prof.tab !== 'saved' && me && prof.user.toLowerCase() === me.toLowerCase()),
    };
    const btns = navEl.querySelectorAll('[data-rk-nav]');
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle('rk-nav-active', !!activeMap[btns[i].dataset.rkNav]);
    }
    if (feedSelect) {
      feedSelect.style.display = p === '/' ? '' : 'none';
      const cur = RocketCore.modules.grid?.getFeedFilter?.() || settingsSync.get()?.profile?.feed?.defaultFeed || 'following';
      feedSelect.value = cur;
    }
    reportAccountName(me);
  };

  const syncLayoutButtons = (active) => {
    if (!shellEl) return;
    const btns = shellEl.querySelectorAll('[data-rk-layout]');
    for (let i = 0; i < btns.length; i += 1) {
      const on = btns[i].dataset.rkLayout === active;
      btns[i].classList.toggle('rk-on', on);
      btns[i].setAttribute('aria-pressed', String(on));
    }
  };

  const syncPauseButton = (isPaused) => {
    if (!pauseBtn) return;
    pauseBtn.replaceChildren(icon(isPaused ? 'play' : 'pause', 16));
    pauseBtn.classList.toggle('rk-btn-paused', !!isPaused);
    pauseBtn.setAttribute('aria-pressed', String(!!isPaused));
  };

  const updateCount = (n) => {
    if (countEl) countEl.textContent = String(n);
  };

  const syncMode = (nextMode) => {
    if (!shellEl) return;
    const isStory = RocketCore.routeKind() === 'story';
    shellEl.classList.toggle('rk-page-mode', nextMode === 'page');
    shellEl.classList.toggle('rk-story-mode', nextMode === 'page' && isStory);
    if (toggleBtn) {
      toggleBtn.replaceChildren(icon(nextMode === 'grid' ? 'close' : 'grid', 16));
      toggleBtn.title = formatShortcut(nextMode === 'grid' ? 'Native feed ({mod}G)' : 'Grid view ({mod}G)');
    }
    syncLayoutButtons(nextMode === 'grid' ? (RocketCore.modules.grid?.getLayout?.() || 'square') : 'list');
    syncActiveNav();
  };

  const ensure = () => {
    injectStyle('topbar', TOPBAR_CSS);
    if (shellEl) return shellEl;

    if (!accountsUnsub) {
      accountsUnsub = ipc.listen('rocket://accounts-updated', (ev) => {
        if (ev?.payload) setAccounts(ev.payload);
      });
    }

    const grid = RocketCore.modules.grid;
    const rocketBtn = makeBtn({
      iconName: 'rocket',
      label: 'Rocket',
      title: 'Rocket',
      cls: 'rk-rocket-btn',
      onclick: () => RocketCore.modules.menus?.openRocketMenu?.(rocketBtn),
    });
    rocketBtn.setAttribute('aria-haspopup', 'menu');
    rocketBtn.setAttribute('aria-expanded', 'false');

    pauseBtn = makeBtn({
      iconName: grid?.isPaused?.() ? 'play' : 'pause',
      title: tr('app.pause', 'Pause / Resume'),
      cls: 'rk-icon-only',
      onclick: () => grid?.togglePause?.(),
    });
    countEl = el('span', { className: 'rk-count rk-grid-only' }, String(grid?.items?.().length || 0));

    feedSelect = el('select', {
      className: 'rk-feed-select',
      'aria-label': 'Feed filter',
      onchange: () => grid?.setFeedFilter?.(feedSelect.value),
    },
      el('option', { value: 'for_you' }, tr('feed.for_you', 'For You')),
      el('option', { value: 'following' }, tr('feed.following', 'Following')),
      el('option', { value: 'favorites' }, tr('feed.favorites', 'Favorites')),
    );

    const left = el('div', { className: 'rk-group' },
      rocketBtn,
      makeBtn({ iconName: 'back', title: tr('app.back', 'Back'), cls: 'rk-icon-only', onclick: () => { grid?.saveSnapshot?.(); history.back(); } }),
      makeBtn({ iconName: 'reload', title: tr('app.reload', 'Reload'), cls: 'rk-icon-only', onclick: () => grid?.reload?.() }),
      pauseBtn,
      feedSelect,
      countEl,
    );

    navEl = el('div', { className: 'rk-capsule', role: 'navigation', 'aria-label': 'Navigation' });
    buildNavItems();

    const seg = el('div', { className: 'rk-capsule', role: 'group', 'aria-label': tr('app.menu_layout', 'Layout') });
    const layoutDefs = [
      ['list', tr('feed.list', 'List')],
      ['square', tr('feed.square', 'Square')],
      ['brief', tr('feed.brief', 'Brief')],
      ['vertical', tr('feed.vertical', 'Vertical')],
      ['horizontal', tr('feed.horizontal', 'Horizontal')],
    ];
    for (const [id, lbl] of layoutDefs) {
      const b = makeBtn({ label: lbl, title: lbl, cls: 'rk-seg', onclick: () => grid?.setLayout?.(id) });
      b.dataset.rkLayout = id;
      seg.appendChild(b);
    }

    const themeBtn = makeBtn({
      iconName: settingsSync.get()?.profile?.appearance?.theme === 'light' ? 'moon' : 'sun',
      title: tr('menu.theme', 'Theme'),
      cls: 'rk-icon-only',
      onclick: () => {
        const cur = settingsSync.get()?.profile?.appearance?.theme || 'oled';
        const next = cur === 'light' ? 'oled' : 'light';
        RocketCore.modules.menus?.updateProfileQuick?.({ theme: next }).catch(() => {});
      },
    });
    toggleBtn = makeBtn({
      iconName: 'grid',
      title: formatShortcut('Toggle grid ({mod}G)'),
      cls: 'rk-icon-only',
      onclick: () => RocketCore.modules.shell?.toggle?.(),
    });

    const utils = el('div', { className: 'rk-capsule' },
      makeBtn({ iconName: 'minus', title: formatShortcut('Smaller tiles ({mod}-)'), cls: 'rk-icon-only rk-grid-only', onclick: () => grid?.resize?.(-40) }),
      makeBtn({ iconName: 'plus', title: formatShortcut('Larger tiles ({mod}+)'), cls: 'rk-icon-only rk-grid-only', onclick: () => grid?.resize?.(40) }),
      themeBtn,
      toggleBtn,
    );

    barEl = el('div', { className: 'rk-bar', role: 'banner' }, left, navEl, el('div', { className: 'rk-group' }, seg, utils));
    shellEl = el('div', { className: 'rk-shell', 'data-rk-ui': 'topbar' }, barEl);
    registerOwnedRoot(shellEl);
    document.body.appendChild(shellEl);

    refreshAccounts();
    syncMode(RocketCore.getShellMode());
    return shellEl;
  };

  const destroy = () => {
    closePopovers();
    if (shellEl) {
      unregisterOwnedRoot(shellEl);
      shellEl.remove();
      shellEl = barEl = navEl = countEl = pauseBtn = toggleBtn = feedSelect = acctBtn = null;
      lastTabSignature = '';
    }
  };

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (acctPop || searchPop)) {
      e.preventDefault();
      closePopovers();
      return;
    }
    if (RocketCore.isAuthPage()) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
    const isMac = RocketCore.platformInfo?.os === 'macos';
    const modPressed = isMac ? (e.metaKey && !e.ctrlKey) : (e.ctrlKey && !e.metaKey);
    if (!modPressed || e.altKey || e.shiftKey) return;
    const k = e.key.toLowerCase();
    if (k === 'g') {
      e.preventDefault();
      RocketCore.modules.shell?.toggle?.();
    } else if (k === '=' || k === '+') {
      e.preventDefault();
      RocketCore.modules.grid?.resize?.(40);
    } else if (k === '-') {
      e.preventDefault();
      RocketCore.modules.grid?.resize?.(-40);
    }
  }, true);

  settingsSync.onChange(() => {
    if (!shellEl || RocketCore.isAuthPage()) return;
    buildNavItems();
    syncActiveNav();
    syncLayoutButtons(RocketCore.modules.grid?.getLayout?.() || 'square');
  });

  RocketCore.modules.topbar = {
    ensure,
    destroy,
    syncMode,
    syncActiveNav,
    syncLayoutButtons,
    syncPauseButton,
    updateCount,
    closePopovers,
  };

  RocketCore.modules.accounts = {
    setAccounts,
    open: openAcctPop,
    refresh: refreshAccounts,
  };
};
