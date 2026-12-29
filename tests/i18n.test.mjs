import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const i18nPath = path.resolve(__dirname, '../ui/js/i18n.js');
const require = createRequire(import.meta.url);
const { DICT, t, formatShortcut } = require(i18nPath);

const REQUIRED_KEYS = [
  // menu.*
  'menu.save',
  'menu.save_all',
  'menu.save_all_posts',
  'menu.copy_media_url',
  'menu.repost',
  'menu.repost_fallback',
  'menu.copy_caption',
  'menu.copy_comment',
  'menu.copy_sticker',
  'menu.open_viewer',
  'menu.auto_scroll',
  'menu.pip',
  'menu.mark_as_seen',
  'menu.exclude_stealth',
  'menu.include_stealth',
  'menu.view_image',
  'menu.copy_to_clipboard',
  'menu.settings',
  'menu.downloads',
  'menu.discreet_mode',
  'menu.theme',
  'menu.profile_public',
  'menu.profile_private',
  'menu.posts',
  'menu.followers',
  'menu.following',
  'menu.username',
  'menu.profile_url',
  'menu.bio',
  // tab.*
  'tab.home',
  'tab.explore',
  'tab.reels',
  'tab.messages',
  'tab.notifications',
  'tab.saved',
  'tab.places',
  'tab.profile',
  'tab.accounts',
  'tab.create',
  // feed.*
  'feed.for_you',
  'feed.following',
  'feed.favorites',
  'feed.list',
  'feed.square',
  'feed.brief',
  'feed.vertical',
  'feed.horizontal',
  'feed.follows_you',
  'feed.not_following_you',
  'feed.load_more',
  'feed.empty',
  'feed.sponsored_hidden',
  'feed.doomscroll_limit',
  'feed.search_viewers',
  // settings.*
  'settings.general',
  'settings.appearance',
  'settings.tabbar',
  'settings.feed',
  'settings.privacy',
  'settings.profile_tools',
  'settings.downloads',
  'settings.backup',
  'settings.tabbar_help',
  'settings.tabbar_hidden',
  'settings.tabbar_restore_defaults',
  'settings.clean_cache',
  'settings.wipe_webview_data',
  // downloads.*
  'downloads.title',
  'downloads.tab_downloads',
  'downloads.tab_retained',
  'downloads.filter_all',
  'downloads.filter_account',
  'downloads.filter_type',
  'downloads.filter_status',
  'downloads.search',
  'downloads.status_active',
  'downloads.status_done',
  'downloads.status_failed',
  'downloads.reveal',
  'downloads.copy_url',
  'downloads.retry',
  'downloads.delete',
  'downloads.delete_file',
  'downloads.clear_completed',
  'downloads.retry_failed',
  'downloads.bulk_delete',
  'downloads.unsent_badge',
  'downloads.clear_account_dms',
  'downloads.empty_downloads',
  'downloads.empty_dms',
  // toast.*
  'toast.saved',
  'toast.saved_count',
  'toast.download_failed',
  'toast.blob_unsupported',
  'toast.copied',
  'toast.link_cleaned',
  'toast.marked_seen',
  'toast.stealth_excluded',
  'toast.stealth_included',
  'toast.discreet_on',
  'toast.discreet_off',
  'toast.cache_cleaned',
  'toast.settings_saved',
  'toast.settings_exported',
  'toast.settings_imported',
  'toast.diagnostics_exported',
  'toast.repost_fallback_done',
  'toast.like_confirm',
  'toast.group_share_confirm',
  'toast.cancel',
  'toast.confirm',
  // app.*
  'app.name',
  'app.menu_rocket',
  'app.menu_edit',
  'app.menu_view',
  'app.menu_layout',
  'app.menu_accounts',
  'app.menu_help',
  'app.add_account',
  'app.account_n',
  'app.diagnose',
  'app.reload',
  'app.pause',
  'app.resume',
  'app.back',
  'app.search_placeholder',
];

test('DICT.en and DICT.vi have identical non-empty string keys', () => {
  const enKeys = Object.keys(DICT.en).sort();
  const viKeys = Object.keys(DICT.vi).sort();

  assert.deepEqual(enKeys, viKeys, 'EN and VI key sets must match exactly');
  assert.ok(enKeys.length > 0, 'Dictionary must not be empty');

  for (const key of enKeys) {
    assert.equal(typeof DICT.en[key], 'string', `en.${key} must be a string`);
    assert.ok(DICT.en[key].trim().length > 0, `en.${key} must be non-empty`);
    assert.equal(typeof DICT.vi[key], 'string', `vi.${key} must be a string`);
    assert.ok(DICT.vi[key].trim().length > 0, `vi.${key} must be non-empty`);
  }

  for (const key of REQUIRED_KEYS) {
    assert.ok(Object.hasOwn(DICT.en, key), `Missing required EN key: ${key}`);
    assert.ok(Object.hasOwn(DICT.vi, key), `Missing required VI key: ${key}`);
  }
});

test('t() translates EN and VI keys cleanly', () => {
  assert.equal(t('en', 'menu.save'), 'Save');
  const viSave = t('vi', 'menu.save');
  assert.equal(typeof viSave, 'string');
  assert.ok(viSave.length > 0);
  assert.notEqual(viSave, 'menu.save');
  assert.notEqual(viSave, 'Save');
});

test('t() returns key when missing', () => {
  assert.equal(t('en', 'missing.key'), 'missing.key');
  assert.equal(t('vi', 'missing.key'), 'missing.key');
});

test('t() falls back to EN when locale is unknown', () => {
  assert.equal(t('fr', 'menu.save'), 'Save');
});

test('t() interpolates placeholder variables cleanly', () => {
  const result = t('vi', 'toast.saved_count', { count: 5 });
  assert.ok(result.includes('5'), `Expected interpolated count 5 in: ${result}`);
  assert.ok(!result.includes('{count}'), `Placeholder {count} should be replaced in: ${result}`);

  const enResult = t('en', 'toast.saved_count', { count: 5 });
  assert.ok(enResult.includes('5'));
  assert.ok(!enResult.includes('{count}'));
});

test('formatShortcut() expands {mod} and {alt} tokens for macOS and Windows', () => {
  assert.equal(
    formatShortcut('{mod}Shift+D', { modKey: '⌘', altKey: '⌥' }),
    '⌘Shift+D',
  );
  assert.equal(
    formatShortcut('{mod}Shift+D', { modKey: 'Ctrl+', altKey: 'Alt+' }),
    'Ctrl+Shift+D',
  );
  assert.equal(
    formatShortcut('{mod}{alt}S', { modKey: '⌘', altKey: '⌥' }),
    '⌘⌥S',
  );
  assert.equal(
    formatShortcut('{mod}{alt}S', { modKey: 'Ctrl+', altKey: 'Alt+' }),
    'Ctrl+Alt+S',
  );
});

test('i18n.js is plain classic JS and attaches globalThis.RocketI18n', () => {
  const src = fs.readFileSync(i18nPath, 'utf8');
  assert.ok(!/^\s*export\s+/m.test(src), 'i18n.js must not use ESM export syntax');
  assert.ok(!/^\s*import\s+/m.test(src), 'i18n.js must not use ESM import syntax');

  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox, { filename: 'i18n.js' });
  assert.ok(sandbox.RocketI18n, 'globalThis.RocketI18n must be defined');
  assert.equal(sandbox.RocketI18n.t('en', 'menu.save'), 'Save');
  assert.equal(
    sandbox.RocketI18n.formatShortcut('{mod}Shift+D', { modKey: '⌘', altKey: '⌥' }),
    '⌘Shift+D',
  );
});
