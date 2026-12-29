import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tabbarPath = path.resolve(__dirname, '../ui/js/tabbar-logic.js');
const require = createRequire(import.meta.url);
const {
  EDITABLE_TABS,
  PINNED_TABS,
  DEFAULT_TABBAR,
  sanitizeTabBar,
  moveTab,
  restoreDefaultTabs,
} = require(tabbarPath);

test('constants match expected editable, pinned, and default tab lists', () => {
  assert.deepEqual(EDITABLE_TABS, [
    'home',
    'explore',
    'reels',
    'messages',
    'notifications',
    'saved',
    'places',
    'profile',
  ]);
  assert.deepEqual(PINNED_TABS, ['accounts', 'create']);
  assert.deepEqual(DEFAULT_TABBAR, {
    visible: ['home', 'explore', 'reels', 'messages', 'notifications', 'saved', 'profile'],
    hidden: ['places'],
  });
});

test('sanitizeTabBar deduplicates, strips unknown & pinned IDs, and ensures every editable tab appears once', () => {
  const input = {
    visible: ['home', 'accounts', 'home', 'bogus', 'reels', 'create'],
    hidden: ['reels', 'places', 'unknown', 'accounts', 'saved'],
  };
  const result = sanitizeTabBar(input);

  assert.deepEqual(result.visible, ['home', 'reels']);
  assert.deepEqual(result.hidden, ['places', 'saved', 'explore', 'messages', 'notifications', 'profile']);

  const all = [...result.visible, ...result.hidden];
  assert.equal(all.length, EDITABLE_TABS.length);
  assert.deepEqual([...all].sort(), [...EDITABLE_TABS].sort());
  assert.ok(!all.includes('accounts'));
  assert.ok(!all.includes('create'));
  assert.ok(!all.includes('bogus'));
  assert.ok(!all.includes('unknown'));
});

test('sanitizeTabBar handles null, undefined, and non-array inputs safely', () => {
  const res = sanitizeTabBar(null);
  assert.deepEqual(res.visible, []);
  assert.deepEqual([...res.hidden].sort(), [...EDITABLE_TABS].sort());

  const res2 = sanitizeTabBar({ visible: 'home', hidden: 42 });
  assert.deepEqual(res2.visible, []);
  assert.deepEqual([...res2.hidden].sort(), [...EDITABLE_TABS].sort());
});

test('moveTab moves reels to hidden[0] without mutating original state', () => {
  const state = restoreDefaultTabs();
  const snapshot = structuredClone(state);

  const next = moveTab(state, 'reels', 'hidden', 0);

  assert.deepEqual(state, snapshot, 'original state must not be mutated');
  assert.equal(next.hidden[0], 'reels');
  assert.deepEqual(next.hidden, ['reels', 'places']);
  assert.ok(!next.visible.includes('reels'));
  assert.equal(next.visible.length + next.hidden.length, EDITABLE_TABS.length);
});

test('moveTab reorders within visible list and clamps out-of-bounds indices', () => {
  const state = restoreDefaultTabs();
  const movedStart = moveTab(state, 'profile', 'visible', -5);
  assert.equal(movedStart.visible[0], 'profile');
  assert.equal(movedStart.visible.length, 7);

  const movedEnd = moveTab(state, 'home', 'visible', 999);
  assert.equal(movedEnd.visible[movedEnd.visible.length - 1], 'home');
  assert.equal(movedEnd.visible.length, 7);

  const movedHiddenEnd = moveTab(state, 'home', 'hidden', 99);
  assert.deepEqual(movedHiddenEnd.hidden, ['places', 'home']);
});

test('moveTab ignores unknown, pinned, or invalid target list without mutating state', () => {
  const state = restoreDefaultTabs();
  const snapshot = structuredClone(state);

  assert.deepEqual(moveTab(state, 'accounts', 'hidden', 0), snapshot);
  assert.deepEqual(moveTab(state, 'create', 'hidden', 0), snapshot);
  assert.deepEqual(moveTab(state, 'nonexistent', 'visible', 0), snapshot);
  assert.deepEqual(moveTab(state, 'reels', 'pinned', 0), snapshot);
  assert.deepEqual(state, snapshot);
});

test('restoreDefaultTabs returns a fresh copy matching DEFAULT_TABBAR', () => {
  const copy1 = restoreDefaultTabs();
  const copy2 = restoreDefaultTabs();

  assert.deepEqual(copy1, {
    visible: ['home', 'explore', 'reels', 'messages', 'notifications', 'saved', 'profile'],
    hidden: ['places'],
  });
  assert.notEqual(copy1, copy2);
  assert.notEqual(copy1.visible, copy2.visible);
  assert.notEqual(copy1.hidden, copy2.hidden);

  copy1.visible.push('places');
  assert.deepEqual(DEFAULT_TABBAR.visible, [
    'home',
    'explore',
    'reels',
    'messages',
    'notifications',
    'saved',
    'profile',
  ]);
  assert.deepEqual(copy2.visible, DEFAULT_TABBAR.visible);
});

test('tabbar-logic.js is plain classic JS and attaches globalThis.RocketTabBar', () => {
  const src = fs.readFileSync(tabbarPath, 'utf8');
  assert.ok(!/^\s*export\s+/m.test(src), 'tabbar-logic.js must not use ESM export syntax');
  assert.ok(!/^\s*import\s+/m.test(src), 'tabbar-logic.js must not use ESM import syntax');

  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox, { filename: 'tabbar-logic.js' });
  assert.ok(sandbox.RocketTabBar, 'globalThis.RocketTabBar must be defined');
  assert.deepEqual(
    Array.from(sandbox.RocketTabBar.restoreDefaultTabs().visible),
    Array.from(DEFAULT_TABBAR.visible),
  );
  assert.deepEqual(Array.from(sandbox.RocketTabBar.PINNED_TABS), ['accounts', 'create']);
});
