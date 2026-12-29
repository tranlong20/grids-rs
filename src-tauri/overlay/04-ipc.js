  const detectFallbackPlatform = () => {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const hint = `${nav.platform || ''} ${nav.userAgent || ''}`;
    const isMac = /mac/i.test(hint);
    return {
      os: isMac ? 'macos' : 'windows',
      arch: '',
      modKey: isMac ? '⌘' : 'Ctrl+',
      altKey: isMac ? '⌥' : 'Alt+',
      appVersion: '0.3.0',
    };
  };

  let platformInfo = detectFallbackPlatform();
  let platformPromise = null;

  const getInvokeFn = () => (
    window.__TAURI__?.core?.invoke ||
    window.__TAURI_INTERNALS__?.invoke ||
    null
  );

  const getListenFn = () => window.__TAURI__?.event?.listen || null;

  const ipc = {
    hasTauri() {
      return typeof getInvokeFn() === 'function';
    },

    invoke(cmd, args) {
      const fn = getInvokeFn();
      if (typeof fn !== 'function') {
        return Promise.resolve(null);
      }
      return Promise.resolve().then(() => fn(cmd, args || {}));
    },

    listen(event, handler) {
      const fn = getListenFn();
      if (typeof fn !== 'function' || typeof handler !== 'function') {
        return Promise.resolve(() => {});
      }
      return Promise.resolve()
        .then(() => fn(event, handler))
        .then((unlisten) => (typeof unlisten === 'function' ? unlisten : () => {}))
        .catch(() => () => {});
    },

    getPlatformInfo() {
      return platformInfo;
    },

    loadPlatformInfo() {
      if (platformPromise) return platformPromise;
      platformPromise = ipc.invoke('get_platform_info')
        .then((info) => {
          if (info && typeof info === 'object' && info.modKey) {
            platformInfo = info;
            RocketCore.platformInfo = platformInfo;
          }
          return platformInfo;
        })
        .catch(() => platformInfo);
      return platformPromise;
    },
  };

  RocketCore.ipc = ipc;
  RocketCore.platformInfo = platformInfo;
