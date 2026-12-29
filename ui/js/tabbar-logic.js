(function (root) {
  'use strict';

  var EDITABLE_TABS = Object.freeze([
    'home',
    'explore',
    'reels',
    'messages',
    'notifications',
    'saved',
    'places',
    'profile',
  ]);

  var PINNED_TABS = Object.freeze(['accounts', 'create']);

  var DEFAULT_TABBAR = Object.freeze({
    visible: Object.freeze([
      'home',
      'explore',
      'reels',
      'messages',
      'notifications',
      'saved',
      'profile',
    ]),
    hidden: Object.freeze(['places']),
  });

  function isEditable(tabId) {
    return typeof tabId === 'string' && EDITABLE_TABS.indexOf(tabId) !== -1;
  }

  function sanitizeTabBar(cfg) {
    var src = cfg && typeof cfg === 'object' ? cfg : {};
    var srcVisible = Array.isArray(src.visible) ? src.visible : [];
    var srcHidden = Array.isArray(src.hidden) ? src.hidden : [];
    var seen = Object.create(null);
    var visible = [];
    var hidden = [];
    var i;
    var tab;

    for (i = 0; i < srcVisible.length; i += 1) {
      tab = srcVisible[i];
      if (isEditable(tab) && !seen[tab]) {
        seen[tab] = true;
        visible.push(tab);
      }
    }

    for (i = 0; i < srcHidden.length; i += 1) {
      tab = srcHidden[i];
      if (isEditable(tab) && !seen[tab]) {
        seen[tab] = true;
        hidden.push(tab);
      }
    }

    for (i = 0; i < EDITABLE_TABS.length; i += 1) {
      tab = EDITABLE_TABS[i];
      if (!seen[tab]) {
        seen[tab] = true;
        hidden.push(tab);
      }
    }

    return {
      visible: visible,
      hidden: hidden,
    };
  }

  function moveTab(state, tabId, targetList, targetIndex) {
    var clean = sanitizeTabBar(state);
    if (!isEditable(tabId)) {
      return clean;
    }
    if (targetList !== 'visible' && targetList !== 'hidden') {
      return clean;
    }

    var nextVisible = clean.visible.filter(function (id) { return id !== tabId; });
    var nextHidden = clean.hidden.filter(function (id) { return id !== tabId; });
    var dest = targetList === 'visible' ? nextVisible : nextHidden;

    var rawIdx = typeof targetIndex === 'number' && !isNaN(targetIndex)
      ? Math.floor(targetIndex)
      : dest.length;
    var idx = Math.max(0, Math.min(rawIdx, dest.length));

    dest.splice(idx, 0, tabId);
    return sanitizeTabBar({
      visible: nextVisible,
      hidden: nextHidden,
    });
  }

  function restoreDefaultTabs() {
    return {
      visible: DEFAULT_TABBAR.visible.slice(),
      hidden: DEFAULT_TABBAR.hidden.slice(),
    };
  }

  var RocketTabBar = {
    EDITABLE_TABS: EDITABLE_TABS,
    PINNED_TABS: PINNED_TABS,
    DEFAULT_TABBAR: DEFAULT_TABBAR,
    sanitizeTabBar: sanitizeTabBar,
    moveTab: moveTab,
    restoreDefaultTabs: restoreDefaultTabs,
  };

  root.RocketTabBar = RocketTabBar;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RocketTabBar;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
