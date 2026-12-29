import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const stealthPath = path.resolve(rootDir, 'src-tauri/overlay/05-stealth-net.js');
const phase2Path = path.resolve(rootDir, 'src-tauri/overlay/16-phase2-features.js');

function createMockElement(tag = 'div') {
  const attrs = new Map();
  const listeners = new Map();
  const children = [];
  const dataset = {};
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: '',
    textContent: '',
    style: { cssText: '', setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
    dataset,
    children,
    parentElement: null,
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    appendChild(child) {
      if (child) {
        child.parentElement = node;
        children.push(child);
      }
      return child;
    },
    append(...items) {
      for (const item of items) {
        if (item) node.appendChild(typeof item === 'string' ? { nodeType: 3, textContent: item } : item);
      }
    },
    replaceChildren(...items) {
      children.length = 0;
      node.append(...items);
    },
    remove() {
      if (node.parentElement) {
        const idx = node.parentElement.children.indexOf(node);
        if (idx >= 0) node.parentElement.children.splice(idx, 1);
        node.parentElement = null;
      }
    },
    contains(other) {
      if (other === node) return true;
      return children.some((c) => c && typeof c.contains === 'function' && c.contains(other));
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
  };
  return node;
}

function loadOverlaySandbox({ accountId = 1, settings = {}, fetchImpl, invokeImpl, listenImpl } = {}) {
  const stealthSrc = fs.readFileSync(stealthPath, 'utf8');
  const phase2Exists = fs.existsSync(phase2Path);
  const phase2Src = phase2Exists ? fs.readFileSync(phase2Path, 'utf8') : '';

  const listeners = new Map();
  const invoked = [];
  const toasts = [];
  const body = createMockElement('body');
  const head = createMockElement('head');
  const docEl = createMockElement('html');

  const document = {
    body,
    head,
    documentElement: docEl,
    readyState: 'complete',
    createElement: (tag) => createMockElement(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const sandbox = {
    console,
    URL,
    URLSearchParams,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Date,
    Math,
    JSON,
    Promise,
    Number,
    String,
    Array,
    Object,
    RegExp,
    Error,
    TextDecoder,
    ArrayBuffer,
    Uint8Array,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    ACCOUNT_ID: accountId,
    document,
    location: { hostname: 'www.instagram.com', pathname: '/nasa/', href: 'https://www.instagram.com/nasa/' },
    innerWidth: 1280,
    innerHeight: 800,
    el: (tag, attrs, ...children) => {
      const node = createMockElement(tag);
      if (typeof attrs === 'string') {
        node.textContent = attrs;
      } else if (attrs && typeof attrs === 'object') {
        for (const [k, v] of Object.entries(attrs)) {
          if (k === 'className') node.className = v;
          else if (k === 'onclick' && typeof v === 'function') node.onclick = v;
          else if (v != null) node.setAttribute(k, v);
        }
      }
      for (const c of children) {
        if (c != null && c !== false) node.appendChild(typeof c === 'string' ? { nodeType: 3, textContent: c } : c);
      }
      return node;
    },
    icon: () => createMockElement('svg'),
    toast: (msg, kind) => toasts.push({ msg, kind }),
    injectStyle: () => {},
    registerOwnedRoot: () => {},
    unregisterOwnedRoot: () => {},
    insideOurs: () => false,
    settingsSync: {
      get: () => settings,
      t: (k) => k,
      onChange: () => {},
    },
    ipc: {
      hasTauri: () => true,
      invoke: (cmd, args) => {
        invoked.push({ cmd, args });
        if (typeof invokeImpl === 'function') return invokeImpl(cmd, args);
        if (cmd === 'check_ffmpeg') {
          return Promise.resolve({ available: true, version: '7.0', path: 'ffmpeg', installHint: 'winget install Gyan.FFmpeg' });
        }
        return Promise.resolve(0);
      },
      listen: (event, handler) => {
        listeners.set(event, handler);
        if (typeof listenImpl === 'function') return listenImpl(event, handler);
        return Promise.resolve(() => listeners.delete(event));
      },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    fetch: fetchImpl || (async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}), text: async () => '{}' })),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.RocketCore = {
    accountId,
    windowKind: 'main',
    modules: {},
    ipc: sandbox.ipc,
    settingsSync: sandbox.settingsSync,
  };

  vm.runInNewContext(`(function () { 'use strict';\n${stealthSrc}\n${phase2Src}\n})();`, sandbox, {
    filename: 'overlay-phase2-bundle.js',
  });

  return { sandbox, listeners, invoked, toasts };
}

test('extractDashStreams parses video and audio, unescapes &amp;, rejects http/non-CDN, sorts descending', () => {
  const { sandbox } = loadOverlaySandbox();
  const S = sandbox.__RocketStealth;
  assert.equal(typeof S.extractDashStreams, 'function', 'extractDashStreams must be exposed on __RocketStealth');

  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<MPD type="static">
  <Period>
    <AdaptationSet id="0" contentType="video" mimeType="video/mp4">
      <Representation id="v_low" width="640" height="360" bandwidth="400000">
        <BaseURL>https://video.cdninstagram.com/v/low.mp4?oh=1&amp;oe=2</BaseURL>
      </Representation>
      <Representation id="v_hd" width="1080" height="1920" bandwidth="2500000">
        <BaseURL>https://scontent.fbcdn.net/v/hd.mp4?a=1&amp;b=2</BaseURL>
      </Representation>
      <Representation id="v_hd_low_bw" width="1080" height="1920" bandwidth="1200000">
        <BaseURL>https://scontent.cdninstagram.com/v/hd_low.mp4</BaseURL>
      </Representation>
      <Representation id="v_http" width="4096" height="2160" bandwidth="9999999">
        <BaseURL>http://scontent.cdninstagram.com/v/insecure.mp4</BaseURL>
      </Representation>
      <Representation id="v_evil" width="4096" height="2160" bandwidth="9999999">
        <BaseURL>https://evil.example.com/v/steal.mp4</BaseURL>
      </Representation>
    </AdaptationSet>
    <AdaptationSet id="1" contentType="audio" mimeType="audio/mp4">
      <Representation id="a_low" bandwidth="64000">
        <BaseURL>https://scontent.cdninstagram.com/a/64k.m4a?x=1&amp;y=2</BaseURL>
      </Representation>
      <Representation id="a_high" bandwidth="128000">
        <BaseURL>https://video.fbcdn.net/a/128k.m4a?x=3&amp;y=4</BaseURL>
      </Representation>
      <Representation id="a_spoof" bandwidth="999000">
        <BaseURL>https://cdninstagram.com.attacker.test/a/bad.m4a</BaseURL>
      </Representation>
    </AdaptationSet>
  </Period>
</MPD>`;

  const parsed = S.extractDashStreams(manifest);
  assert.equal(parsed.video.length, 3);
  assert.equal(parsed.video[0].url, 'https://scontent.fbcdn.net/v/hd.mp4?a=1&b=2');
  assert.equal(parsed.video[0].width, 1080);
  assert.equal(parsed.video[0].bitrate, 2500000);
  assert.equal(parsed.video[1].url, 'https://scontent.cdninstagram.com/v/hd_low.mp4');
  assert.equal(parsed.video[2].url, 'https://video.cdninstagram.com/v/low.mp4?oh=1&oe=2');

  assert.equal(parsed.audio.length, 2);
  assert.equal(parsed.audio[0].url, 'https://video.fbcdn.net/a/128k.m4a?x=3&y=4');
  assert.equal(parsed.audio[0].bitrate, 128000);
  assert.equal(parsed.audio[1].url, 'https://scontent.cdninstagram.com/a/64k.m4a?x=1&y=2');
});

const clonePlain = (v) => JSON.parse(JSON.stringify(v));

test('extractDashStreams handles malformed XML and invalid inputs gracefully', () => {
  const { sandbox } = loadOverlaySandbox();
  const S = sandbox.__RocketStealth;
  assert.deepEqual(clonePlain(S.extractDashStreams('')), { video: [], audio: [] });
  assert.deepEqual(clonePlain(S.extractDashStreams(null)), { video: [], audio: [] });
  assert.deepEqual(clonePlain(S.extractDashStreams('<AdaptationSet contentType="video"><Representation width="1080"><BaseURL>broken')), { video: [], audio: [] });
  assert.deepEqual(clonePlain(S.extractDashStreams(12345)), { video: [], audio: [] });
});

test('extractMediaVersions and ingestPayload pair video_dash_manifest audioUrl and cap __RocketAudioCache at 500', () => {
  const { sandbox } = loadOverlaySandbox();
  const S = sandbox.__RocketStealth;
  assert.ok(sandbox.__RocketAudioCache instanceof sandbox.Map, '__RocketAudioCache must be a Map');

  const dashXml = `<MPD><Period>
    <AdaptationSet contentType="video" mimeType="video/mp4">
      <Representation width="720" height="1280" bandwidth="1500000">
        <BaseURL>https://video.cdninstagram.com/dash_720.mp4?a=1&amp;b=2</BaseURL>
      </Representation>
    </AdaptationSet>
    <AdaptationSet contentType="audio" mimeType="audio/mp4">
      <Representation bandwidth="96000">
        <BaseURL>https://video.fbcdn.net/audio_96.m4a?c=3&amp;d=4</BaseURL>
      </Representation>
    </AdaptationSet>
  </Period></MPD>`;

  const payload = {
    items: [{
      code: 'REEL_DASH_1',
      id: '111222333',
      video_versions: [
        { url: 'https://video.cdninstagram.com/prog.mp4', width: 720, height: 1280 },
      ],
      video_dash_manifest: dashXml,
    }],
  };

  const extracted = S.extractMediaVersions(payload);
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].candidates[0].audioUrl, 'https://video.fbcdn.net/audio_96.m4a?c=3&d=4');

  S.ingestPayload(payload);
  assert.equal(sandbox.__RocketAudioCache.get('REEL_DASH_1'), 'https://video.fbcdn.net/audio_96.m4a?c=3&d=4');
  assert.equal(sandbox.__RocketAudioCache.get('111222333'), 'https://video.fbcdn.net/audio_96.m4a?c=3&d=4');
  const cached = sandbox.__RocketMediaCache.get('REEL_DASH_1');
  assert.ok(cached.some((c) => c.audioUrl === 'https://video.fbcdn.net/audio_96.m4a?c=3&d=4'));

  // Verify bounded cap of 500
  for (let i = 0; i < 520; i += 1) {
    S.ingestPayload({
      code: `DASH_CAP_${i}`,
      video_versions: [{ url: `https://video.cdninstagram.com/v_${i}.mp4`, width: 720, height: 1280 }],
      video_dash_manifest: `<MPD><Period><AdaptationSet contentType="audio"><Representation bandwidth="64000"><BaseURL>https://video.fbcdn.net/a_${i}.m4a</BaseURL></Representation></AdaptationSet></Period></MPD>`,
    });
  }
  assert.equal(sandbox.__RocketAudioCache.size, 500);
  assert.ok(sandbox.__RocketAudioCache.has('DASH_CAP_519'));
  assert.ok(!sandbox.__RocketAudioCache.has('DASH_CAP_0'));
});

test('shouldPauseOnStatus detects 429, 401, 403 and challenge/checkpoint/login_required markers', () => {
  const { sandbox } = loadOverlaySandbox();
  const P2 = sandbox.__RocketPhase2;
  assert.ok(P2 && typeof P2.shouldPauseOnStatus === 'function', '__RocketPhase2.shouldPauseOnStatus must exist');

  assert.equal(P2.shouldPauseOnStatus(429, null), true);
  assert.equal(P2.shouldPauseOnStatus(401, {}), true);
  assert.equal(P2.shouldPauseOnStatus(403, {}), true);
  assert.equal(P2.shouldPauseOnStatus(200, { message: 'challenge_required', status: 'fail' }), true);
  assert.equal(P2.shouldPauseOnStatus(200, { message: 'checkpoint_required' }), true);
  assert.equal(P2.shouldPauseOnStatus(200, { message: 'login_required' }), true);
  assert.equal(P2.shouldPauseOnStatus(200, { error_type: 'Challenge_Required' }), true);
  assert.equal(P2.shouldPauseOnStatus(200, { status: 'ok', items: [] }), false);
  assert.equal(P2.shouldPauseOnStatus(200, null), false);
});

test('parseProfilePageResponse extracts items, hasNext, endCursor and handles malformed payloads', () => {
  const { sandbox } = loadOverlaySandbox();
  const P2 = sandbox.__RocketPhase2;
  assert.ok(P2 && typeof P2.parseProfilePageResponse === 'function');

  const feedRes = P2.parseProfilePageResponse({
    items: [
      {
        code: 'POST1',
        media_type: 1,
        user: { username: 'nasa' },
        image_versions2: {
          candidates: [
            { url: 'https://scontent.cdninstagram.com/p1_small.jpg', width: 320, height: 320 },
            { url: 'https://scontent.cdninstagram.com/p1_large.jpg', width: 1080, height: 1080 },
          ],
        },
      },
      {
        code: 'REEL1',
        media_type: 2,
        product_type: 'clips',
        user: { username: 'nasa' },
        video_versions: [
          { url: 'https://video.fbcdn.net/r1.mp4', width: 1080, height: 1920 },
        ],
        video_dash_manifest: '<MPD><Period><AdaptationSet contentType="audio"><Representation bandwidth="128000"><BaseURL>https://video.cdninstagram.com/r1_a.m4a</BaseURL></Representation></AdaptationSet></Period></MPD>',
      },
      {
        code: 'BAD_HOST',
        image_versions2: {
          candidates: [{ url: 'https://evil.example.com/nope.jpg', width: 1080, height: 1080 }],
        },
      },
    ],
    more_available: true,
    next_max_id: 'CURSOR_ABC',
  });

  assert.equal(feedRes.hasNext, true);
  assert.equal(feedRes.endCursor, 'CURSOR_ABC');
  assert.equal(feedRes.items.length, 2);
  assert.equal(feedRes.items[0].mediaId, 'POST1');
  assert.equal(feedRes.items[0].mediaType, 'post');
  assert.equal(feedRes.items[0].url, 'https://scontent.cdninstagram.com/p1_large.jpg');
  assert.equal(feedRes.items[1].mediaId, 'REEL1');
  assert.equal(feedRes.items[1].mediaType, 'reel');
  assert.equal(feedRes.items[1].audioUrl, 'https://video.cdninstagram.com/r1_a.m4a');

  const gqlRes = P2.parseProfilePageResponse({
    data: {
      user: {
        edge_owner_to_timeline_media: {
          page_info: { has_next_page: true, end_cursor: 'GQL_CUR' },
          edges: [
            {
              node: {
                shortcode: 'GQL1',
                is_video: false,
                display_url: 'https://scontent.cdninstagram.com/gql1.jpg',
                owner: { username: 'nasa' },
              },
            },
          ],
        },
      },
    },
  });
  assert.equal(gqlRes.hasNext, true);
  assert.equal(gqlRes.endCursor, 'GQL_CUR');
  assert.equal(gqlRes.items.length, 1);
  assert.equal(gqlRes.items[0].mediaId, 'GQL1');

  assert.deepEqual(clonePlain(P2.parseProfilePageResponse(null)), { items: [], hasNext: false, endCursor: null });
  assert.deepEqual(clonePlain(P2.parseProfilePageResponse('not-json')), { items: [], hasNext: false, endCursor: null });
  assert.deepEqual(clonePlain(P2.parseProfilePageResponse({})), { items: [], hasNext: false, endCursor: null });
});

test('extractWatchItems respects includePosts/includeReels/includeStories, pairs audioUrl, caps at 100', () => {
  const { sandbox } = loadOverlaySandbox();
  const P2 = sandbox.__RocketPhase2;
  assert.ok(P2 && typeof P2.extractWatchItems === 'function');

  sandbox.__RocketAudioCache.set('REEL_A', 'https://video.fbcdn.net/reel_a.m4a');

  const payloads = {
    posts: [
      { code: 'POST_A', media_type: 1, image_versions2: { candidates: [{ url: 'https://scontent.cdninstagram.com/pa.jpg', width: 1080, height: 1080 }] } },
    ],
    reels: [
      { code: 'REEL_A', media_type: 2, product_type: 'clips', video_versions: [{ url: 'https://video.cdninstagram.com/ra.mp4', width: 1080, height: 1920 }] },
    ],
    stories: [
      { id: 'STORY_A', media_type: 1, image_versions2: { candidates: [{ url: 'https://scontent.cdninstagram.com/sa.jpg', width: 1080, height: 1920 }] } },
    ],
  };

  const postsOnly = P2.extractWatchItems(payloads, { username: 'nasa', includePosts: true, includeReels: false, includeStories: false });
  assert.equal(postsOnly.length, 1);
  assert.equal(postsOnly[0].mediaId, 'POST_A');
  assert.equal(postsOnly[0].mediaType, 'post');

  const reelsAndStories = P2.extractWatchItems(payloads, {
    username: 'nasa',
    includePosts: false,
    includeReels: true,
    includeStories: true,
    audioCache: sandbox.__RocketAudioCache,
  });
  assert.equal(reelsAndStories.length, 2);
  assert.equal(reelsAndStories[0].mediaId, 'REEL_A');
  assert.equal(reelsAndStories[0].mediaType, 'reel');
  assert.equal(reelsAndStories[0].audioUrl, 'https://video.fbcdn.net/reel_a.m4a');
  assert.equal(reelsAndStories[1].mediaId, 'STORY_A');
  assert.equal(reelsAndStories[1].mediaType, 'story');

  // Verify 100-item hard cap
  const manyPosts = Array.from({ length: 140 }, (_, i) => ({
    code: `CAP_${i}`,
    media_type: 1,
    image_versions2: { candidates: [{ url: `https://scontent.cdninstagram.com/cap_${i}.jpg`, width: 1080, height: 1080 }] },
  }));
  const capped = P2.extractWatchItems({ posts: manyPosts }, { username: 'nasa', includePosts: true, includeReels: false, includeStories: false });
  assert.equal(capped.length, 100);
});

test('watch-check listener ignores other accountId and reports 429 error cleanly', async () => {
  const { sandbox, listeners, invoked } = loadOverlaySandbox({
    accountId: 2,
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Please wait a few minutes' }),
      text: async () => '{"message":"Please wait a few minutes"}',
    }),
  });

  const handler = listeners.get('rocket://watch-check');
  assert.equal(typeof handler, 'function', 'Must subscribe to rocket://watch-check');

  // Wrong accountId must be ignored
  await handler({ payload: { watchId: 'w-other', accountId: 1, username: 'nasa', includePosts: true } });
  assert.equal(invoked.length, 0);

  // Matching accountId on 429 reports items: [] and error string
  await handler({ payload: { watchId: 'w-2', accountId: 2, username: 'nasa', includePosts: true, includeReels: false, includeStories: false } });
  const report = invoked.find((c) => c.cmd === 'watch_report_items');
  assert.ok(report, 'Must call watch_report_items on error');
  assert.equal(report.args.accountId, 2);
  assert.equal(report.args.watchId, 'w-2');
  assert.deepEqual(clonePlain(report.args.items), []);
  assert.match(report.args.error, /429/);
  assert.equal(typeof sandbox.__RocketPhase2.startProfileArchive, 'function');
});

test('startProfileArchive auto-pauses on challenge_required without retry loop and cancel clears state', async () => {
  let calls = 0;
  const { sandbox, toasts } = loadOverlaySandbox({
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ message: 'challenge_required', status: 'fail' }),
      };
    },
  });
  const P2 = sandbox.__RocketPhase2;
  P2.startProfileArchive({ username: 'nasa', userId: '12345', maxItems: 100 });
  await new Promise((r) => setTimeout(r, 40));

  const state = P2.getArchiveState();
  assert.equal(calls, 1, 'Must pause immediately and never retry-loop on challenge_required');
  assert.equal(state.paused, true);
  assert.match(state.pauseReason, /challenge_required/i);
  assert.ok(toasts.some((t) => /challenge_required/i.test(t.msg)));
  assert.equal(P2.cancelArchive(), true);
  assert.equal(P2.getArchiveState(), null);
});
