  let discreetMode = false;

  const applyDiscreet = (on) => {
    discreetMode = !!on;
    if (document.documentElement) {
      document.documentElement.classList.toggle('rk-discreet', discreetMode);
    }
    return discreetMode;
  };

  const isDiscreet = () => discreetMode;

  const toggleDiscreet = () => {
    const prev = discreetMode;
    const next = !prev;
    applyDiscreet(next);
    const labelKey = next ? 'toast.discreet_on' : 'toast.discreet_off';
    const msg = settingsSync.t(labelKey);
    toast(
      msg !== labelKey ? msg : (next ? 'Discreet mode enabled' : 'Discreet mode disabled'),
      'info',
      { allowInDiscreet: true, duration: 1800 },
    );

    return settingsSync.updateQuickState({ discreetMode: next })
      .then((updated) => {
        if (updated && updated.quickState) {
          applyDiscreet(updated.quickState.discreetMode);
        }
        return discreetMode;
      })
      .catch(() => {
        applyDiscreet(prev);
        return discreetMode;
      });
  };

  const isDiscreetShortcut = (e) => {
    if (!e || !e.shiftKey || e.altKey) return false;
    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    if (key !== 'd' && e.code !== 'KeyD') return false;
    const isMac = RocketCore.platformInfo?.os === 'macos';
    if (isMac) return !!e.metaKey && !e.ctrlKey;
    return !!e.ctrlKey && !e.metaKey;
  };

  settingsSync.onChange((settings) => {
    if (settings && settings.quickState) {
      applyDiscreet(settings.quickState.discreetMode);
    }
  });

  addEventListener('keydown', (e) => {
    if (isDiscreetShortcut(e)) {
      e.preventDefault();
      e.stopPropagation();
      toggleDiscreet();
    }
  }, true);

  RocketCore.discreet = {
    applyDiscreet,
    toggleDiscreet,
    isDiscreet,
  };
