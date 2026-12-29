  const BASE_FONT_SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const RE_HEX_COLOR = /^#([0-9a-f]{6})$/i;

  const DEFAULT_EFFECTIVE_SETTINGS = {
    accountId: ACCOUNT_ID,
    language: 'en',
    profileId: 'default',
    profile: {
      id: 'default',
      name: 'Default',
      appearance: {
        theme: 'oled',
        accent: '#F99131',
        fontFamily: 'system',
        fontScale: 100,
      },
      tabBar: {
        visible: ['home', 'explore', 'reels', 'messages', 'notifications', 'saved', 'profile'],
        hidden: ['places'],
      },
      feed: {
        defaultFeed: 'following',
        hideAds: true,
        hideSuggestions: true,
        hiddenActions: [],
        disableAutoplay: false,
        likeConfirm: false,
        preventGroupShare: true,
        dateFormat: 'relative',
      },
      reels: {
        disableDoomscroll: false,
        doomscrollLimit: 10,
        hideSuggestions: true,
      },
      stories: {
        preventAutoAdvance: false,
        hideSuggestions: true,
        searchViewers: true,
        dateFormat: 'relative',
      },
      stealth: {
        storiesHideSeen: false,
        storiesLocalAutoSeen: false,
        storiesExclude: [],
        dmHideSeen: false,
        dmHideTyping: false,
        dmRetainDeleted: false,
        dmExclude: [],
        stripLinkTracking: true,
      },
      profileTools: {
        viewImage: true,
        copyMenu: true,
        showStats: true,
        followBackBadge: true,
        statSpoofs: {},
      },
      downloads: {
        dir: null,
        quality: 'ask',
        filenameTemplate: 'rocket-{author}-{id}-{index}',
      },
    },
    quickState: {
      discreetMode: false,
      autoScroll: false,
      layout: 'square',
      tileSize: 260,
    },
  };

  let currentSettings = DEFAULT_EFFECTIVE_SETTINGS;
  let settingsListeners = new Set();
  let settingsUnsub = null;
  let systemThemeMedia = null;
  let systemThemeHandler = null;

  const hexToSoftRgba = (hex, alpha) => {
    const clean = hex.slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const hexToHover = (hex) => {
    const clean = hex.slice(1);
    const shift = (v) => Math.max(0, Math.min(255, Math.round(v * 0.88)));
    const r = shift(parseInt(clean.slice(0, 2), 16));
    const g = shift(parseInt(clean.slice(2, 4), 16));
    const b = shift(parseInt(clean.slice(4, 6), 16));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };

  const resolveTheme = (theme) => {
    if (theme === 'system') {
      const dark = typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      return dark ? 'dark' : 'light';
    }
    if (theme === 'light' || theme === 'dark' || theme === 'oled') return theme;
    return 'oled';
  };

  const applyThemeTokens = (appearance) => {
    const root = document.documentElement;
    if (!root || !appearance) return;

    root.setAttribute('data-theme', resolveTheme(appearance.theme));

    if (typeof appearance.accent === 'string' && RE_HEX_COLOR.test(appearance.accent.trim())) {
      const hex = appearance.accent.trim();
      root.style.setProperty('--rk-accent', hex);
      root.style.setProperty('--rk-accent-hover', hexToHover(hex));
      root.style.setProperty('--rk-accent-soft', hexToSoftRgba(hex, 0.2));
    }

    const scale = Math.max(90, Math.min(125, Number(appearance.fontScale) || 100));
    root.style.setProperty('--rk-scale', String(scale / 100));

    const fam = String(appearance.fontFamily || 'system').trim();
    if (!fam || fam.toLowerCase() === 'system') {
      root.style.removeProperty('--rk-font-sans');
      root.style.removeProperty('--rk-active-font');
    } else if (fam === 'JetBrains Mono') {
      root.style.setProperty('--rk-font-sans', `"JetBrains Mono", ${BASE_FONT_SANS}`);
      root.style.setProperty('--rk-active-font', '"JetBrains Mono", var(--rk-font-mono)');
    } else {
      const safeFam = fam.replace(/["'\\;{}]/g, '');
      if (safeFam) {
        root.style.setProperty('--rk-font-sans', `"${safeFam}", ${BASE_FONT_SANS}`);
        root.style.setProperty('--rk-active-font', `"${safeFam}", var(--rk-font-sans)`);
      } else {
        root.style.removeProperty('--rk-font-sans');
        root.style.removeProperty('--rk-active-font');
      }
    }
  };

  const ensureSystemThemeListener = () => {
    if (systemThemeMedia || typeof window.matchMedia !== 'function') return;
    systemThemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
    systemThemeHandler = () => {
      if (currentSettings?.profile?.appearance?.theme === 'system') {
        applyThemeTokens(currentSettings.profile.appearance);
      }
    };
    if (typeof systemThemeMedia.addEventListener === 'function') {
      systemThemeMedia.addEventListener('change', systemThemeHandler);
    } else if (typeof systemThemeMedia.addListener === 'function') {
      systemThemeMedia.addListener(systemThemeHandler);
    }
  };

  const notifySettingsListeners = (settings) => {
    for (const fn of settingsListeners) {
      try {
        fn(settings);
      } catch {
        // Keep other listeners running if one throws.
      }
    }
  };

  const applySettings = (settings) => {
    if (!settings || typeof settings !== 'object') return currentSettings;
    currentSettings = settings;
    applyThemeTokens(settings.profile?.appearance);
    const root = document.documentElement;
    if (root) {
      root.dataset.rkLang = settings.language === 'vi' ? 'vi' : 'en';
      root.classList.toggle('rk-discreet', !!settings.quickState?.discreetMode);
    }
    ensureSystemThemeListener();
    notifySettingsListeners(currentSettings);
    return currentSettings;
  };

  const subscribeSettingsUpdates = () => {
    if (settingsUnsub) return;
    settingsUnsub = ipc.listen('rocket://settings-updated', (event) => {
      const payload = event && event.payload ? event.payload : null;
      if (payload && payload.accountId != null && Number(payload.accountId) !== ACCOUNT_ID) {
        return;
      }
      settingsSync.load();
    });
  };

  const settingsSync = {
    get() {
      return currentSettings;
    },

    getLang() {
      return currentSettings?.language === 'vi' ? 'vi' : 'en';
    },

    t(key, vars) {
      const i18n = RocketCore.I18n || globalThis.RocketI18n;
      if (i18n && typeof i18n.t === 'function') {
        return i18n.t(settingsSync.getLang(), key, vars);
      }
      return key;
    },

    apply: applySettings,

    onChange(fn, opts) {
      if (typeof fn !== 'function') return () => {};
      settingsListeners.add(fn);
      if (opts && opts.immediate) {
        try {
          fn(currentSettings);
        } catch {
          // Ignore immediate listener error.
        }
      }
      return () => {
        settingsListeners.delete(fn);
      };
    },

    load() {
      subscribeSettingsUpdates();
      return ipc.invoke('get_settings', { accountId: ACCOUNT_ID })
        .then((res) => {
          if (res && typeof res === 'object') {
            return applySettings(res);
          }
          return applySettings(currentSettings);
        })
        .catch(() => applySettings(currentSettings));
    },

    updateQuickState(patch) {
      return ipc.invoke('set_account_quick_state', {
        accountId: ACCOUNT_ID,
        patch: patch || {},
      }).then((res) => {
        if (res && typeof res === 'object') {
          return applySettings(res);
        }
        return currentSettings;
      });
    },
  };

  RocketCore.settingsSync = settingsSync;
