(function () {
  'use strict';

  if (typeof window === 'undefined' || window !== window.top) return;
  if (!/(^|\.)instagram\.com$/i.test(location.hostname)) return;
  if (window.__rocketBooted) return;
  window.__rocketBooted = true;

  const ACCOUNT_ID = Number(window.__ROCKET_ACCOUNT_ID) || 1;
  const WINDOW_KIND = typeof window.__ROCKET_WINDOW_KIND === 'string' && window.__ROCKET_WINDOW_KIND
    ? window.__ROCKET_WINDOW_KIND
    : 'main';

  const RESERVED = new Set([
    'explore', 'reels', 'direct', 'accounts', 'notifications', 'stories',
    'p', 'reel', 'tv', 'about', 'legal', 'privacy', 'terms', 'press',
    'api', 'developer', 'directory', 'challenge', 'oauth', 'session',
    'consent', 'two_factor',
  ]);

  const RE_IG_HOST = /(^|\.)instagram\.com$/i;
  const RE_POST_DETAIL = /^\/(?:p|reel|tv)\//;
  const RE_USER_PATH = /^\/([\w.]{1,30})\/?$/;
  const RE_SHORTCODE = /\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/;
  const RE_VALID_USER = /^[\w.]{1,30}$/;

  const ownedRoots = new Set();

  const registerOwnedRoot = (node) => {
    if (node) ownedRoots.add(node);
    return node;
  };

  const unregisterOwnedRoot = (node) => {
    if (node) ownedRoots.delete(node);
  };

  const insideOurs = (node) => {
    if (!node) return false;
    if (node.closest && typeof node.closest === 'function') {
      if (node.closest('[data-rk-ui]')) return true;
    }
    for (const root of ownedRoots) {
      if (root && typeof root.contains === 'function' && root.contains(node)) {
        return true;
      }
    }
    return false;
  };

  const RocketCore = (window.__RocketCore = window.__RocketCore || {});
  RocketCore.accountId = ACCOUNT_ID;
  RocketCore.windowKind = WINDOW_KIND;
  RocketCore.constants = Object.assign(RocketCore.constants || {}, {
    RESERVED,
    RE_IG_HOST,
    RE_POST_DETAIL,
    RE_USER_PATH,
    RE_SHORTCODE,
    RE_VALID_USER,
  });
  RocketCore.ownedRoots = ownedRoots;
  RocketCore.registerOwnedRoot = registerOwnedRoot;
  RocketCore.unregisterOwnedRoot = unregisterOwnedRoot;
  RocketCore.insideOurs = insideOurs;
  RocketCore.modules = RocketCore.modules || {};
  RocketCore.I18n = globalThis.RocketI18n || null;
  RocketCore.TabBar = globalThis.RocketTabBar || null;
