  const RE_AUTH_PATHS = /^\/(?:accounts\/(?:login|emailsignup|password|onetap|two_factor)|two_factor|challenge|consent)(?:\/|$)/i;

  let shellMode = 'none'; // 'grid' | 'page' | 'none'
  let lastPath = location.pathname;
  let syncObserver = null;
  let syncTimer = 0;
  let tokensReady = false;

  const ensureTokens = () => {
    if (tokensReady) return;
    tokensReady = true;
    injectTokens();
    ipc.loadPlatformInfo();
    settingsSync.load();
  };

  const isAuthPage = () => {
    if (RE_AUTH_PATHS.test(location.pathname)) return true;
    if (typeof document.querySelector === 'function') {
      if (document.querySelector('input[name="password"], input[name="verificationCode"]')) {
        return true;
      }
    }
    return false;
  };

  const profilePathMatch = (p = location.pathname) => {
    let s = 0;
    let e = p.length;
    if (p.charCodeAt(0) === 47) s = 1;
    if (e > s && p.charCodeAt(e - 1) === 47) e -= 1;
    if (e <= s) return null;
    const segs = p.slice(s, e).split('/');
    if (!segs.length || RESERVED.has(segs[0].toLowerCase()) || /\.(?:html?|php|json)$/i.test(segs[0])) {
      return null;
    }
    if (segs.length === 1) return { user: segs[0], tab: 'posts' };
    if (segs.length === 2 && (segs[1] === 'saved' || segs[1] === 'reels' || segs[1] === 'tagged')) {
      return { user: segs[0], tab: segs[1] };
    }
    return null;
  };

  const routeKind = (p = location.pathname) => {
    if (p.startsWith('/stories')) return 'story';
    if (
      p.startsWith('/direct') ||
      p.startsWith('/notifications') ||
      p.startsWith('/accounts') ||
      p.startsWith('/reels')
    ) {
      return 'page';
    }
    if (RE_POST_DETAIL.test(p)) return 'page';
    if (p === '/explore/locations/' || p === '/explore/locations') return 'page';
    if (p === '/' || p.startsWith('/explore') || profilePathMatch(p)) return 'grid';
    return 'page';
  };

  const gridOffForRoute = () => {
    try {
      return sessionStorage.getItem('gridview-off') === '1';
    } catch {
      return false;
    }
  };

  const setShellMode = (nextMode) => {
    if (nextMode !== 'none') ensureTokens();
    shellMode = nextMode;
    if (document.documentElement) {
      document.documentElement.dataset.rkShellMode = nextMode;
    }
    const shellMod = RocketCore.modules.shell;
    if (shellMod && typeof shellMod.setMode === 'function') {
      try {
        shellMod.setMode(nextMode);
      } catch {
        // Keep core router alive even if an optional UI module fails.
      }
    }
  };

  const syncShell = () => {
    if (isAuthPage()) {
      if (shellMode !== 'none') setShellMode('none');
      return;
    }
    const p = location.pathname;
    const changed = p !== lastPath;
    if (changed) lastPath = p;

    const kind = routeKind(p);
    const wantGrid = kind === 'grid' && !gridOffForRoute() && WINDOW_KIND !== 'dm';
    const nextMode = wantGrid ? 'grid' : 'page';

    if (shellMode === 'none' || changed || shellMode !== nextMode) {
      setShellMode(nextMode);
    }
    const shellMod = RocketCore.modules.shell;
    if (shellMod && typeof shellMod.sync === 'function') {
      try {
        shellMod.sync({ mode: shellMode, path: p, routeKind: kind, changed });
      } catch {
        // Keep core router alive.
      }
    }
  };

  const scheduleSync = () => {
    if (syncTimer) return;
    syncTimer = setTimeout(() => {
      syncTimer = 0;
      syncShell();
    }, 80);
  };

  const hookHistory = () => {
    for (const fn of ['pushState', 'replaceState']) {
      const orig = history[fn];
      if (typeof orig === 'function') {
        history[fn] = function (...args) {
          const res = orig.apply(this, args);
          scheduleSync();
          return res;
        };
      }
    }
    addEventListener('popstate', scheduleSync);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleSync();
    });
  };

  const startObserver = () => {
    if (syncObserver || !document.body || typeof MutationObserver !== 'function') return;
    syncObserver = new MutationObserver((records) => {
      for (let i = 0; i < records.length; i += 1) {
        if (!insideOurs(records[i].target)) {
          scheduleSync();
          return;
        }
      }
    });
    syncObserver.observe(document.body, { childList: true, subtree: true });
  };

  const boot = () => {
    if (!isAuthPage()) {
      ensureTokens();
    }
    syncShell();
    hookHistory();
    startObserver();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  RocketCore.isAuthPage = isAuthPage;
  RocketCore.profilePathMatch = profilePathMatch;
  RocketCore.routeKind = routeKind;
  RocketCore.setShellMode = setShellMode;
  RocketCore.getShellMode = () => shellMode;
  RocketCore.syncShell = syncShell;
  RocketCore.scheduleSync = scheduleSync;

  window.__rocket = {
    __ready: true,
    accountId: ACCOUNT_ID,
    windowKind: WINDOW_KIND,
    shellMode: () => shellMode,
    routeKind,
    isAuthPage,
    toggleDiscreet,
    isDiscreet,
    getSettings: () => settingsSync.get(),
    reloadSettings: () => settingsSync.load(),
    openSettings: (section) => ipc.invoke('open_utility_window', {
      kind: 'settings',
      section: section || null,
      accountId: ACCOUNT_ID,
    }),
    openDownloads: () => ipc.invoke('open_utility_window', {
      kind: 'downloads',
      section: null,
      accountId: ACCOUNT_ID,
    }),
    openRetainedDms: () => ipc.invoke('open_utility_window', {
      kind: 'retained-dms',
      section: null,
      accountId: ACCOUNT_ID,
    }),
    toast,
    core: RocketCore,
    modules: RocketCore.modules,
  };

  window.__gridview = {
    __ready: true,
    toggleDiscreet,
    toast,
    layout: (name) => RocketCore.modules.grid?.setLayout?.(name),
    diagnose: () => RocketCore.modules.shell?.diagnose?.(),
    save: () => RocketCore.modules.viewer?.save?.() || RocketCore.modules.downloads?.saveCurrent?.(),
    resize: (delta) => RocketCore.modules.grid?.resize?.(delta),
    setAccounts: (state) => RocketCore.modules.accounts?.setAccounts?.(state),
    openAccounts: () => RocketCore.modules.accounts?.open?.(),
    goHome: () => {
      try { sessionStorage.setItem('gridview-off', ''); } catch {}
      location.assign('https://www.instagram.com/');
    },
    reload: () => location.reload(),
    stats: () => (
      RocketCore.modules.grid?.stats?.() || {
        mode: shellMode,
        items: 0,
        seen: 0,
        stories: 0,
        paused: false,
      }
    ),
    toggle: () => {
      if (RocketCore.modules.shell?.toggle) {
        RocketCore.modules.shell.toggle();
        return;
      }
      const next = shellMode === 'grid' ? 'page' : 'grid';
      try { sessionStorage.setItem('gridview-off', next === 'grid' ? '' : '1'); } catch {}
      setShellMode(next);
    },
  };
})();
