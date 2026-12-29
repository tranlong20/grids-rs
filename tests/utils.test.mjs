import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const utilsPath = path.resolve(rootDir, 'src-tauri/overlay/07-utils.js');
const tokensCssJsPath = path.resolve(rootDir, 'src-tauri/overlay/02-tokens.css.js');
const tokensCssPath = path.resolve(rootDir, 'ui/css/tokens.css');
const tabbarPath = path.resolve(rootDir, 'ui/js/tabbar-logic.js');
const i18nPath = path.resolve(rootDir, 'ui/js/i18n.js');

function loadUtilsSandbox(extra = {}) {
  const tabbarSrc = fs.readFileSync(tabbarPath, 'utf8');
  const i18nSrc = fs.readFileSync(i18nPath, 'utf8');
  const utilsSrc = fs.readFileSync(utilsPath, 'utf8');

  const sandbox = {
    URL,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    RegExp,
    console,
    setTimeout,
    clearTimeout,
    RocketCore: {
      platformInfo: extra.platformInfo || { os: 'windows', modKey: 'Ctrl+', altKey: 'Alt+' },
    },
    window: null,
    document: null,
    navigator: {},
    ...extra,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;

  vm.runInNewContext(tabbarSrc, sandbox, { filename: 'tabbar-logic.js' });
  vm.runInNewContext(i18nSrc, sandbox, { filename: 'i18n.js' });
  const wrapped = `(function () {\n'use strict';\nconst RocketCore = globalThis.RocketCore;\n${utilsSrc}\n})();`;
  vm.runInNewContext(wrapped, sandbox, { filename: '07-utils.js' });
  return sandbox;
}

test('stripTracking strips all known tracking params and preserves functional ones', () => {
  const { RocketCore } = loadUtilsSandbox();
  const { stripTracking } = RocketCore;

  const dirty =
    'https://www.instagram.com/p/ABC123/?igsh=xyz&igshid=123&fbclid=fb&utm_source=ig&utm_medium=web&utm_campaign=c&utm_term=t&utm_content=ct&ref=r&si=s&gclid=g&img_index=2&hl=vi&taken_by=alice#top';
  const cleaned = stripTracking(dirty);
  const parsed = new URL(cleaned);

  for (const param of [
    'igsh',
    'igshid',
    'fbclid',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'ref',
    'si',
    'gclid',
  ]) {
    assert.equal(parsed.searchParams.has(param), false, `expected ${param} to be stripped`);
  }

  assert.equal(parsed.searchParams.get('img_index'), '2');
  assert.equal(parsed.searchParams.get('hl'), 'vi');
  assert.equal(parsed.searchParams.get('taken_by'), 'alice');
  assert.equal(parsed.hash, '#top');
  assert.equal(parsed.pathname, '/p/ABC123/');
});

test('stripTracking leaves mixed-case tracking params stripped and invalid URLs unchanged', () => {
  const { RocketCore } = loadUtilsSandbox();
  const { stripTracking } = RocketCore;

  const mixed = 'https://www.instagram.com/reel/XYZ/?UTM_SOURCE=foo&FbClId=bar&hl=en';
  assert.equal(stripTracking(mixed), 'https://www.instagram.com/reel/XYZ/?hl=en');

  const noTracking = 'https://www.instagram.com/alice/?hl=en';
  assert.equal(stripTracking(noTracking), noTracking);

  assert.equal(stripTracking('not a valid url'), 'not a valid url');
  assert.equal(stripTracking(''), '');
  assert.equal(stripTracking('/relative/path?igsh=1'), '/relative/path?igsh=1');
  assert.equal(stripTracking(null), null);
});

test('formatDate handles relative, preset patterns, custom tokens, and invalid dates', () => {
  const { RocketCore } = loadUtilsSandbox();
  const { formatDate } = RocketCore;

  const now = new Date(2026, 11, 29, 15, 30, 0).getTime(); // Dec 29, 2026 15:30 local
  assert.equal(formatDate(now - 20 * 1000, 'relative', 'en', now), 'just now');
  assert.equal(formatDate(now - 5 * 60 * 1000, 'relative', 'en', now), '5m ago');
  assert.equal(formatDate(now - 2 * 60 * 60 * 1000, 'relative', 'en', now), '2h ago');
  assert.equal(formatDate(now - 3 * 24 * 60 * 60 * 1000, 'relative', 'en', now), '3d ago');
  assert.equal(formatDate(now - 2 * 7 * 24 * 60 * 60 * 1000, 'relative', 'en', now), '2w ago');

  assert.equal(formatDate(now - 20 * 1000, 'relative', 'vi', now), 'vừa xong');
  assert.equal(formatDate(now - 5 * 60 * 1000, 'relative', 'vi', now), '5 phút trước');
  assert.equal(formatDate(now - 2 * 60 * 60 * 1000, 'relative', 'vi', now), '2 giờ trước');

  const sample = new Date(2026, 11, 29, 14, 5, 9); // Dec 29, 2026 14:05:09 local
  assert.equal(formatDate(sample, 'YYYY-MM-DD HH:mm', 'en', now), '2026-12-29 14:05');
  assert.equal(formatDate(sample, 'DD/MM/YYYY HH:mm', 'en', now), '29/12/2026 14:05');
  assert.equal(formatDate(sample, 'MMM D, YYYY h:mm A', 'en', now), 'Dec 29, 2026 2:05 PM');
  assert.equal(formatDate(sample, 'YYYY/MM/DD [at] HH:mm:ss', 'en', now), '2026/12/29 at 14:05:09');
  assert.equal(formatDate(new Date(2026, 0, 5, 0, 3, 0), 'MMM D, YYYY h:mm A', 'en', now), 'Jan 5, 2026 12:03 AM');

  assert.equal(formatDate('not-a-date', 'YYYY-MM-DD HH:mm'), '');
  assert.equal(formatDate(NaN, 'relative'), '');
  assert.equal(formatDate(null, 'relative'), '');
  assert.equal(formatDate(undefined, 'DD/MM/YYYY HH:mm'), '');
  assert.equal(formatDate(new Date('invalid'), 'YYYY-MM-DD HH:mm'), '');
});

test('sanitizeTabBar delegates to RocketTabBar and preserves Task 7 invariants', () => {
  const { RocketCore, RocketTabBar } = loadUtilsSandbox();
  const { sanitizeTabBar } = RocketCore;

  const input = {
    visible: ['home', 'accounts', 'home', 'bogus', 'reels', 'create'],
    hidden: ['reels', 'places', 'unknown', 'accounts', 'saved'],
  };
  const result = sanitizeTabBar(input);
  assert.deepEqual(
    { visible: Array.from(result.visible), hidden: Array.from(result.hidden) },
    { visible: Array.from(RocketTabBar.sanitizeTabBar(input).visible), hidden: Array.from(RocketTabBar.sanitizeTabBar(input).hidden) },
  );

  assert.deepEqual(Array.from(result.visible), ['home', 'reels']);
  assert.deepEqual(Array.from(result.hidden), ['places', 'saved', 'explore', 'messages', 'notifications', 'profile']);
  assert.equal(result.visible.length + result.hidden.length, RocketTabBar.EDITABLE_TABS.length);
  assert.ok(!result.visible.includes('accounts'));
  assert.ok(!result.hidden.includes('create'));

  const empty = sanitizeTabBar(null);
  assert.deepEqual(Array.from(empty.visible), []);
  assert.deepEqual([...empty.hidden].sort(), [...RocketTabBar.EDITABLE_TABS].sort());
});

test('formatShortcut expands platform tokens via RocketI18n', () => {
  const mac = loadUtilsSandbox({ platformInfo: { os: 'macos', modKey: '⌘', altKey: '⌥' } });
  assert.equal(mac.RocketCore.formatShortcut('{mod}Shift+D'), '⌘Shift+D');
  assert.equal(mac.RocketCore.formatShortcut('{mod}{alt}S'), '⌘⌥S');

  const win = loadUtilsSandbox({ platformInfo: { os: 'windows', modKey: 'Ctrl+', altKey: 'Alt+' } });
  assert.equal(win.RocketCore.formatShortcut('{mod}Shift+D'), 'Ctrl+Shift+D');
  assert.equal(win.RocketCore.formatShortcut('{mod}{alt}S'), 'Ctrl+Alt+S');
});

test('02-tokens.css.js strips relative ../fonts/ @font-face blocks and adds discreet rule', () => {
  const rawTokens = fs.readFileSync(tokensCssPath, 'utf8');
  const modSrc = fs.readFileSync(tokensCssJsPath, 'utf8');
  const appendedStyles = [];
  const sandbox = {
    __ROCKET_TOKENS_CSS: rawTokens,
    RocketCore: {},
    document: {
      adoptedStyleSheets: undefined,
      head: { appendChild: (el) => appendedStyles.push(el) },
      documentElement: { appendChild: (el) => appendedStyles.push(el) },
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        textContent: '',
        attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; },
      }),
    },
    CSSStyleSheet: undefined,
    console,
    globalThis: null,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;

  const wrapped = `(function () {\n'use strict';\nconst RocketCore = globalThis.RocketCore;\n${modSrc}\n})();`;
  vm.runInNewContext(wrapped, sandbox, { filename: '02-tokens.css.js' });
  sandbox.RocketCore.injectTokens();

  assert.equal(appendedStyles.length, 1);
  const injected = appendedStyles[0].textContent;
  assert.ok(!injected.includes('../fonts/'), 'relative ../fonts/ URLs must be stripped');
  assert.ok(!/@font-face/i.test(injected), 'relative @font-face blocks must be removed');
  assert.ok(injected.includes('[data-theme="oled"]'), 'theme tokens must be preserved');
  assert.ok(
    /\.rk-discreet\s+\[data-rk-ui\]\s*\{[^}]*display:\s*none\s*!important/i.test(injected),
    'discreet mode rule must hide [data-rk-ui]',
  );
});
