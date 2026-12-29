import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const stealthPath = path.resolve(rootDir, 'src-tauri/overlay/05-stealth-net.js');
const dmStealthPath = path.resolve(rootDir, 'src-tauri/overlay/13-dm-stealth.js');

function createMockClassList() {
  const set = new Set();
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      const next = force === undefined ? !set.has(c) : !!force;
      if (next) set.add(c);
      else set.delete(c);
      return next;
    },
    contains: (c) => set.has(c),
  };
}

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
    classList: createMockClassList(),
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        dataset[camel] = String(v);
      }
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    appendChild(child) {
      if (child) {
        child.parentElement = node;
        children.push(child);
      }
      return child;
    },
    insertBefore(child, ref) {
      if (!child) return child;
      child.parentElement = node;
      const idx = children.indexOf(ref);
      if (idx >= 0) children.splice(idx, 0, child);
      else children.push(child);
      return child;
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
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const list = listeners.get(evt?.type) || [];
      for (const fn of list) fn(evt);
      return true;
    },
    click() {
      node.dispatchEvent({ type: 'click', stopPropagation() {}, preventDefault() {} });
    },
    querySelector(sel) {
      return node.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const attrMatch = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(sel);
      const visit = (cur) => {
        for (const ch of cur.children || []) {
          if (ch.nodeType !== 1) continue;
          let matched = false;
          if (sel === ch.tagName.toLowerCase()) matched = true;
          else if (attrMatch) {
            const val = ch.getAttribute(attrMatch[1]);
            matched = attrMatch[2] === undefined ? val !== null : val === attrMatch[2];
          } else if (sel.startsWith('.') && ch.className.split(/\s+/).includes(sel.slice(1))) {
            matched = true;
          }
          if (matched) out.push(ch);
          visit(ch);
        }
      };
      visit(node);
      return out;
    },
    cloneNode(deep) {
      const copy = createMockElement(node.tagName);
      copy.className = node.className;
      copy.textContent = node.textContent;
      for (const [k, v] of attrs.entries()) copy.setAttribute(k, v);
      if (deep) {
        for (const ch of children) {
          if (ch.cloneNode) copy.appendChild(ch.cloneNode(true));
        }
      }
      return copy;
    },
  };
  return node;
}

function loadStealthSandbox(opts = {}) {
  const stealthSrc = fs.readFileSync(stealthPath, 'utf8');
  const invoked = [];
  const dispatchedEvents = [];
  const winListeners = new Map();

  let currentSettings = opts.settings || {
    accountId: 1,
    language: 'en',
    profile: {
      stealth: {
        storiesHideSeen: false,
        storiesExclude: [],
        dmHideSeen: false,
        dmHideTyping: false,
        dmRetainDeleted: false,
        dmExclude: [],
        stripLinkTracking: true,
      },
    },
  };

  class MockResponse {
    constructor(body = '', init = {}) {
      this._body = typeof body === 'string' ? body : String(body);
      this.status = init.status ?? 200;
      this.ok = this.status >= 200 && this.status < 300;
      this.headers = new Map(Object.entries(init.headers || {}));
    }
    clone() {
      return new MockResponse(this._body, {
        status: this.status,
        headers: Object.fromEntries(this.headers.entries()),
      });
    }
    async text() {
      return this._body;
    }
    async json() {
      return JSON.parse(this._body);
    }
  }
  MockResponse.prototype.headersGet = function (k) {
    return this.headers.get(k);
  };

  const rawFetchCalls = [];
  const rawFetch = opts.fetch || (async (url, init) => {
    rawFetchCalls.push({ url: String(url), init });
    return new MockResponse('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  });

  const xhrSent = [];
  class MockXHR {
    constructor() {
      this.readyState = 0;
      this.status = 0;
      this.responseText = '';
      this.response = '';
      this._listeners = new Map();
    }
    open(method, url) {
      this._method = method;
      this._url = url;
      this.readyState = 1;
    }
    send(body) {
      xhrSent.push({ method: this._method, url: this._url, body });
      this.readyState = 4;
      this.status = 200;
      this.responseText = '{"ok":true}';
      this.response = this.responseText;
      this._fire('load');
      this._fire('readystatechange');
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    dispatchEvent(evt) {
      const type = evt && evt.type;
      if (!type) return true;
      for (const fn of this._listeners.get(type) || []) fn.call(this, evt);
      if (type === 'load' && typeof this.onload === 'function') this.onload(evt);
      if (type === 'loadend' && typeof this.onloadend === 'function') this.onloadend(evt);
      if (type === 'readystatechange' && typeof this.onreadystatechange === 'function') {
        this.onreadystatechange(evt);
      }
      return true;
    }
    _fire(type) {
      this.dispatchEvent({ type });
    }
    getResponseHeader(name) {
      return name.toLowerCase() === 'content-type' ? 'application/json' : null;
    }
  }

  const wsSent = [];
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this._listeners = new Map();
      this._onmessage = null;
    }
    send(data) {
      wsSent.push(data);
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    _emitMessage(data) {
      const evt = { type: 'message', data };
      for (const fn of this._listeners.get('message') || []) fn(evt);
      if (typeof this._onmessage === 'function') this._onmessage(evt);
    }
  }
  Object.defineProperty(MockWebSocket.prototype, 'onmessage', {
    configurable: true,
    enumerable: true,
    get() { return this._onmessage; },
    set(fn) { this._onmessage = fn; },
  });
  MockWebSocket.OPEN = 1;

  class MockEvent {
    constructor(type) {
      this.type = type;
    }
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const settingsListeners = new Set();
  const sandbox = {
    URL,
    URLSearchParams,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    Math,
    Date,
    RegExp,
    Error,
    Promise,
    Uint8Array,
    ArrayBuffer,
    TextDecoder,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Response: MockResponse,
    XMLHttpRequest: MockXHR,
    WebSocket: MockWebSocket,
    Event: MockEvent,
    CustomEvent: MockCustomEvent,
    location: {
      hostname: 'www.instagram.com',
      pathname: opts.pathname || '/',
      href: `https://www.instagram.com${opts.pathname || '/'}`,
      search: '',
    },
    fetch: rawFetch,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(evt) {
      dispatchedEvents.push(evt);
      for (const fn of winListeners.get(evt?.type) || []) fn(evt);
      return true;
    },
    ACCOUNT_ID: opts.accountId || 1,
    WINDOW_KIND: opts.windowKind || 'main',
    RocketCore: {
      accountId: opts.accountId || 1,
      windowKind: opts.windowKind || 'main',
      constants: {
        RESERVED: new Set(['direct', 'explore', 'reels', 'stories', 'accounts', 'notifications', 'p', 'reel', 'tv']),
      },
      ipc: {
        hasTauri: () => (opts.hasTauri !== undefined ? opts.hasTauri : true),
        invoke(cmd, args) {
          invoked.push({ cmd, args });
          if (opts.onInvoke) return opts.onInvoke(cmd, args);
          return Promise.resolve(currentSettings);
        },
      },
      settingsSync: {
        get: () => currentSettings,
        getLang: () => currentSettings.language || 'en',
        t: (k) => k,
        onChange(fn, o) {
          settingsListeners.add(fn);
          if (o?.immediate) fn(currentSettings);
          return () => settingsListeners.delete(fn);
        },
        load: () => Promise.resolve(currentSettings),
      },
      modules: {},
      isAuthPage: () => false,
    },
    setSettings(next) {
      currentSettings = next;
      for (const fn of settingsListeners) fn(next);
    },
    _invoked: invoked,
    _dispatchedEvents: dispatchedEvents,
    _rawFetchCalls: rawFetchCalls,
    _xhrSent: xhrSent,
    _wsSent: wsSent,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;

  const wrapped = `(function () {\n'use strict';\nconst { ACCOUNT_ID, WINDOW_KIND, RocketCore } = globalThis;\nconst ipc = RocketCore.ipc;\n${stealthSrc}\n})();`;
  vm.runInNewContext(wrapped, sandbox, { filename: '05-stealth-net.js' });
  return sandbox;
}

function loadDmStealthIntoSandbox(sandbox, opts = {}) {
  const dmSrc = fs.readFileSync(dmStealthPath, 'utf8');
  const body = createMockElement('body');
  const head = createMockElement('head');
  const html = createMockElement('html');
  html.appendChild(head);
  html.appendChild(body);
  const owned = new Set();

  if (opts.headerText) {
    const header = createMockElement('header');
    const h2 = createMockElement('h2');
    h2.textContent = opts.headerText;
    header.appendChild(h2);
    body.appendChild(header);
  }
  if (opts.headerLink) {
    const header = createMockElement('header');
    const a = createMockElement('a');
    a.setAttribute('href', opts.headerLink);
    a.textContent = opts.headerText || '';
    header.appendChild(a);
    body.appendChild(header);
  }

  const doc = {
    documentElement: html,
    head,
    body,
    readyState: 'complete',
    createElement: createMockElement,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    getElementById: (id) => {
      const find = (node) => {
        for (const ch of node.children || []) {
          if (ch.nodeType === 1 && ch.getAttribute('id') === id) return ch;
          const hit = find(ch);
          if (hit) return hit;
        }
        return null;
      };
      return find(html);
    },
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener: () => {},
  };

  sandbox.document = doc;
  sandbox.RocketCore.registerOwnedRoot = (n) => { owned.add(n); return n; };
  sandbox.RocketCore.unregisterOwnedRoot = (n) => { owned.delete(n); };
  sandbox.RocketCore.insideOurs = (n) => owned.has(n);
  sandbox.RocketCore.injectStyle = () => {};
  sandbox.RocketCore.icon = (name) => createMockElement(`svg-${name}`);
  sandbox.RocketCore.el = (tag, attrs, ...children) => {
    const node = createMockElement(tag);
    if (typeof attrs === 'string') node.className = attrs;
    else if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'className' || k === 'class') node.className = String(v);
        else if (k === 'text' || k === 'textContent') node.textContent = String(v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) node.setAttribute(k, '');
        else node.setAttribute(k, String(v));
      }
    }
    const append = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(append);
      else if (typeof c === 'object' && c.nodeType) node.appendChild(c);
      else node.appendChild(doc.createTextNode(String(c)));
    };
    children.forEach(append);
    return node;
  };
  sandbox._toasts = [];
  sandbox.RocketCore.toast = (msg, kind) => sandbox._toasts.push({ msg, kind });

  const wrapped = `(function () {\n'use strict';\nconst { ACCOUNT_ID, WINDOW_KIND, RocketCore } = globalThis;\nconst { ipc, settingsSync, registerOwnedRoot, unregisterOwnedRoot, insideOurs, injectStyle, icon, el, toast } = RocketCore;\nconst { RESERVED } = RocketCore.constants;\n${dmSrc}\n})();`;
  vm.runInNewContext(wrapped, sandbox, { filename: '13-dm-stealth.js' });
  return { doc, body, owned };
}

test('isStorySeenRequest detects story seen endpoints and ignores normal requests', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/stories/reel/seen', ''), true);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/story/seen/', '{}'), true);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/reels/seen/', ''), true);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/graphql/query', 'fb_api_req_friendly_name=PolarisAPIStorySeenMutation'), true);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/graphql/query', JSON.stringify({ variables: { view_seen_at: 1700000000 } })), true);

  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/feed/timeline/', ''), false);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/users/web_profile_info/?username=alice', ''), false);
  assert.equal(S.isStorySeenRequest('https://www.instagram.com/api/v1/stories/reels_media/', ''), false);
});

test('isDmSeenRequest detects DM seen endpoints and ignores message sends', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/direct_v2/threads/123456/items/999/seen/', ''), true);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/direct_v2/threads/123456/seen/', ''), true);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/graphql/query', '{"action":"mark_seen","thread_id":"123"}'), true);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/graphql/query', '{"mutation":"update_seen"}'), true);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/direct_v2/inbox/', 'seen_state=true'), true);

  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/direct_v2/threads/broadcast/text/', 'text=hello'), false);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/direct_v2/threads/broadcast/reaction/', 'reaction_type=like'), false);
  assert.equal(S.isDmSeenRequest('https://www.instagram.com/api/v1/feed/user/123/', ''), false);
});

test('isDmTypingPayload detects typing indicators and ignores normal messages', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  assert.equal(S.isDmTypingPayload('{"action":"indicate_activity","thread_id":"123"}'), true);
  assert.equal(S.isDmTypingPayload('{"action": "indicate_activity", "thread_id": "123"}'), true);
  assert.equal(S.isDmTypingPayload('{"typing":true,"recipient":"bob"}'), true);
  assert.equal(S.isDmTypingPayload('{"is_typing": true}'), true);
  assert.equal(S.isDmTypingPayload({ action: 'indicate_activity', thread_id: '123' }), true);
  assert.equal(S.isDmTypingPayload({ is_typing: true }), true);
  assert.equal(S.isDmTypingPayload(new TextEncoder().encode('{"typing":true}')), true);

  assert.equal(S.isDmTypingPayload('{"action":"send_item","text":"hello"}'), false);
  assert.equal(S.isDmTypingPayload('{"typing":false}'), false);
  assert.equal(S.isDmTypingPayload({ text: 'on my way', is_typing: false }), false);
  assert.equal(S.isDmTypingPayload(''), false);
});

test('extractMediaVersions extracts sorted image and video candidates with depth guard', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  const payload = {
    data: {
      items: [
        {
          id: '111_222',
          code: 'ABC123',
          image_versions2: {
            candidates: [
              { url: 'https://scontent.cdninstagram.com/small.jpg', width: 320, height: 320 },
              { url: 'https://scontent.cdninstagram.com/large.jpg', width: 1080, height: 1350 },
              { url: 'http://insecure.example.com/bad.jpg', width: 2000, height: 2000 },
            ],
          },
          video_versions: [
            { url: 'https://scontent.cdninstagram.com/v720.mp4', width: 720, height: 1280, bitrate: 1500000 },
            { url: 'https://scontent.cdninstagram.com/v1080.mp4', width: 1080, height: 1920, bitrate: 3200000 },
          ],
        },
      ],
    },
  };

  const results = S.extractMediaVersions(payload);
  assert.equal(results.length, 1);
  assert.equal(results[0].mediaId, 'ABC123');
  assert.equal(results[0].candidates[0].url, 'https://scontent.cdninstagram.com/v1080.mp4');
  assert.equal(results[0].candidates[0].bitrate, 3200000);
  assert.ok(results[0].candidates.every((c) => c.url.startsWith('https://')));
  assert.equal(results[0].candidates.length, 4);

  // Circular reference must not throw or loop infinitely
  const cyclic = { code: 'CYC1', image_versions2: { candidates: [{ url: 'https://scontent.cdninstagram.com/c.jpg', width: 100, height: 100 }] } };
  cyclic.self = cyclic;
  const cyclicRes = S.extractMediaVersions(cyclic);
  assert.equal(cyclicRes.length, 1);
  assert.equal(cyclicRes[0].mediaId, 'CYC1');
});

test('isSponsoredNode accurately identifies ads and ignores organic posts', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  assert.equal(S.isSponsoredNode({ is_sponsored: true }), true);
  assert.equal(S.isSponsoredNode({ ad_id: '987654321' }), true);
  assert.equal(S.isSponsoredNode({ sponsored_data: { ad_id: '12' } }), true);
  assert.equal(S.isSponsoredNode({ injected: { is_ad_label: true } }), true);

  assert.equal(S.isSponsoredNode({ is_sponsored: false, ad_id: '', sponsored_data: null }), false);
  assert.equal(S.isSponsoredNode({ id: 'organic_1', injected: { is_ad_label: false } }), false);
  assert.equal(S.isSponsoredNode(null), false);
  assert.equal(S.isSponsoredNode('sponsored'), false);
});

test('extractFriendshipStatus parses username and followedBy/following pairs', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  const payload = {
    users: [
      {
        username: 'Alice_IG',
        friendship_status: { followed_by: true, following: false },
      },
      {
        username: 'bob',
        friendship_status: { followed_by: false, following: true },
      },
      {
        username: 'no_status_user',
      },
    ],
  };

  const plain = (v) => JSON.parse(JSON.stringify(v));
  const parsed = S.extractFriendshipStatus(payload);
  assert.equal(parsed.length, 2);
  assert.deepEqual(plain(parsed[0]), { username: 'alice_ig', followedBy: true, following: false });
  assert.deepEqual(plain(parsed[1]), { username: 'bob', followedBy: false, following: true });
});

test('extractDmMessages and extractUnsendEvents handle incoming messages and unsend envelopes', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  const dmPayload = {
    thread: {
      thread_id: '3402823668417103',
      items: [
        {
          item_id: 'msg_100',
          user_id: '42',
          username: 'alice',
          text: 'meet at 5pm',
          timestamp: '1700000000000000', // IG microseconds
          visual_media: {
            media: {
              image_versions2: {
                candidates: [{ url: 'https://scontent.cdninstagram.com/dm.jpg', width: 800, height: 600 }],
              },
            },
          },
        },
      ],
    },
  };

  const msgs = S.extractDmMessages(dmPayload);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].id, 'msg_100');
  assert.equal(msgs[0].threadId, '3402823668417103');
  assert.equal(msgs[0].sender, 'alice');
  assert.equal(msgs[0].text, 'meet at 5pm');
  assert.deepEqual(Array.from(msgs[0].mediaUrls), ['https://scontent.cdninstagram.com/dm.jpg']);
  assert.equal(msgs[0].originalTs, 1700000000000);

  const unsendEvents = S.extractUnsendEvents({
    event: 'patch',
    data: [
      {
        op: 'remove',
        path: '/direct_v2/threads/3402823668417103/items/msg_100',
      },
      {
        action: 'item_removed',
        thread_id: '3402823668417103',
        item_id: 'msg_101',
      },
    ],
  });
  const plain = (v) => JSON.parse(JSON.stringify(v));
  assert.equal(unsendEvents.length, 2);
  assert.deepEqual(plain(unsendEvents[0]), { threadId: '3402823668417103', id: 'msg_100' });
  assert.deepEqual(plain(unsendEvents[1]), { threadId: '3402823668417103', id: 'msg_101' });

  const deletedList = S.extractUnsendEvents({
    thread_id: 't99',
    deleted_item_ids: ['d1', 'd2'],
  });
  assert.deepEqual(plain(deletedList), [
    { threadId: 't99', id: 'd1' },
    { threadId: 't99', id: 'd2' },
  ]);
});

test('runtime hooks block seen/typing requests, honor allowOnceSeen, and retain unsent DMs', async () => {
  const sb = loadStealthSandbox({
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          storiesHideSeen: true,
          storiesExclude: ['vipuser'],
          dmHideSeen: true,
          dmHideTyping: true,
          dmRetainDeleted: true,
          dmExclude: [],
          stripLinkTracking: true,
        },
      },
    },
  });

  // Globals exposed
  assert.ok(sb.__RocketMediaCache instanceof sb.Map);
  assert.ok(sb.__RocketFriendshipCache instanceof sb.Map);
  assert.ok(sb.__RocketBlockedAdIds instanceof sb.Set);
  assert.equal(typeof sb.__RocketAllowOnceSeen, 'function');

  // Story seen blocked when enabled
  const blockedStory = await sb.fetch('https://www.instagram.com/api/v1/stories/reel/seen', {
    method: 'POST',
    body: JSON.stringify({ reel_id: 'r1' }),
  });
  assert.equal(blockedStory.status, 200);
  assert.equal(sb._rawFetchCalls.length, 0);

  // Manual allow-once lets the very next seen request pass through
  sb.__RocketAllowOnceSeen('r1');
  assert.equal(sb.__RocketAllowOnceSeen.has('r1'), true);
  await sb.fetch('https://www.instagram.com/api/v1/stories/reel/seen', {
    method: 'POST',
    body: JSON.stringify({ reel_id: 'r1' }),
  });
  assert.equal(sb._rawFetchCalls.length, 1);

  // Next one is blocked again
  await sb.fetch('https://www.instagram.com/api/v1/stories/reel/seen', {
    method: 'POST',
    body: JSON.stringify({ reel_id: 'r1' }),
  });
  assert.equal(sb._rawFetchCalls.length, 1);

  // WebSocket typing blocked; normal message passes through
  const ws = new sb.WebSocket('wss://edge-chat.instagram.com/chat');
  ws.send('{"action":"indicate_activity","thread_id":"t1"}');
  assert.equal(sb._wsSent.length, 0);
  ws.send('{"action":"send_item","text":"hi"}');
  assert.equal(sb._wsSent.length, 1);

  // Incoming DM message followed by unsend retains locally + dispatches event
  ws._emitMessage(JSON.stringify({
    thread_id: 't1',
    items: [{ item_id: 'm1', username: 'alice', text: 'secret text', timestamp: '1700000000000' }],
  }));
  ws._emitMessage(JSON.stringify({
    op: 'remove',
    path: '/direct_v2/threads/t1/items/m1',
  }));

  await new Promise((r) => setTimeout(r, 0));

  const retainCalls = sb._invoked.filter((c) => c.cmd === 'retain_dm_message');
  assert.equal(retainCalls.length, 1);
  assert.equal(retainCalls[0].args.msg.id, 'm1');
  assert.equal(retainCalls[0].args.msg.text, 'secret text');
  assert.ok(sb._dispatchedEvents.some((e) => e.type === 'rocket:dm-retained' && e.detail.id === 'm1'));
});

test('depth>24 and malformed JSON inputs are handled defensively without throwing', () => {
  const { __RocketStealth: S } = loadStealthSandbox();

  // Build object nested 30 levels deep
  let deep = { code: 'TOO_DEEP', image_versions2: { candidates: [{ url: 'https://scontent.cdninstagram.com/d.jpg', width: 100, height: 100 }] } };
  for (let i = 0; i < 30; i += 1) {
    deep = { child: deep };
  }
  assert.doesNotThrow(() => S.extractMediaVersions(deep));
  assert.equal(S.extractMediaVersions(deep).length, 0);
  assert.doesNotThrow(() => S.extractFriendshipStatus(deep));
  assert.doesNotThrow(() => S.extractDmMessages(deep));
  assert.doesNotThrow(() => S.extractUnsendEvents(deep));

  // Malformed JSON strings
  for (const bad of ['{broken', '[1,2,', '{"nested":', '', null, undefined, 42]) {
    assert.doesNotThrow(() => S.ingestPayload(bad));
    assert.deepEqual(Array.from(S.extractDmMessages(bad)), []);
    assert.deepEqual(Array.from(S.extractUnsendEvents(bad)), []);
  }
});

test('thread_id to username mapping enables dmExclude on numeric DM endpoints and clamps fields to 128 chars', async () => {
  const sb = loadStealthSandbox({
    pathname: '/direct/t/99887766/',
    windowKind: 'dm',
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          storiesHideSeen: false,
          storiesExclude: [],
          dmHideSeen: true,
          dmHideTyping: true,
          dmRetainDeleted: true,
          dmExclude: ['alice'],
        },
      },
    },
  });

  // Ingest DM thread payload mapping numeric thread_id -> alice
  sb.__RocketStealth.ingestPayload({
    thread_id: '99887766',
    users: [{ username: 'Alice' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('99887766'), 'alice');
  assert.equal(sb.__RocketStealth.isExcluded('dm', 'https://www.instagram.com/api/v1/direct_v2/threads/99887766/seen/', ''), true);

  // Excluded user's DM seen request passes through to real fetch
  await sb.fetch('https://www.instagram.com/api/v1/direct_v2/threads/99887766/seen/', { method: 'POST', body: '{}' });
  assert.equal(sb._rawFetchCalls.length, 1);

  // Non-excluded thread is still blocked
  await sb.fetch('https://www.instagram.com/api/v1/direct_v2/threads/11223344/seen/', { method: 'POST', body: '{}' });
  assert.equal(sb._rawFetchCalls.length, 1);

  // Field lengths clamped to 128 chars (matching commands.rs MAX_RETAINED_FIELD_CHARS)
  const longId = 'x'.repeat(200);
  const longThread = 't'.repeat(200);
  const longSender = 'u'.repeat(200);
  const msgs = sb.__RocketStealth.extractDmMessages({
    thread_id: longThread,
    items: [{ item_id: longId, username: longSender, text: 'hello', timestamp: '1700000000000' }],
  });
  assert.equal(msgs[0].id.length, 128);
  assert.equal(msgs[0].threadId.length, 128);
  assert.equal(msgs[0].sender.length, 128);
});

test('retain_dm_message rejection suppresses rocket:dm-retained event without unhandled rejection', async () => {
  const sb = loadStealthSandbox({
    onInvoke: (cmd) => {
      if (cmd === 'retain_dm_message') return Promise.reject(new Error('disk full'));
      return Promise.resolve({});
    },
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          dmRetainDeleted: true,
        },
      },
    },
  });

  sb.__RocketStealth.ingestPayload({
    thread_id: 't_err',
    items: [{ item_id: 'm_err', username: 'bob', text: 'boom', timestamp: '1700000000000' }],
  });
  sb.__RocketStealth.ingestPayload({
    op: 'remove',
    path: '/direct_v2/threads/t_err/items/m_err',
  });

  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sb._invoked.filter((c) => c.cmd === 'retain_dm_message').length, 1);
  assert.equal(sb._dispatchedEvents.filter((e) => e.type === 'rocket:dm-retained').length, 0);
});

test('blocked XMLHttpRequest dispatches readystatechange, load, and loadend events via addEventListener', async () => {
  const sb = loadStealthSandbox({
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          storiesHideSeen: true,
          storiesExclude: [],
          dmHideSeen: false,
          dmHideTyping: false,
          dmRetainDeleted: false,
          dmExclude: [],
        },
      },
    },
  });

  const events = [];
  let propLoadCalls = 0;
  const xhr = new sb.XMLHttpRequest();
  xhr.addEventListener('readystatechange', () => events.push('readystatechange'));
  xhr.addEventListener('load', () => events.push('load'));
  xhr.addEventListener('loadend', () => events.push('loadend'));
  xhr.onload = () => { propLoadCalls += 1; };
  xhr.open('POST', 'https://www.instagram.com/api/v1/stories/reel/seen');
  xhr.send('{}');

  await new Promise((r) => setTimeout(r, 15));
  assert.equal(sb._xhrSent.length, 0);
  assert.equal(xhr.readyState, 4);
  assert.equal(xhr.status, 200);
  assert.deepEqual(events, ['readystatechange', 'load', 'loadend']);
  assert.equal(propLoadCalls, 1, 'onload property fired once without double-firing');
});

test('setDmSessionOverride propagates and clears when persisted settings change', () => {
  const sb = loadStealthSandbox({
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          dmHideSeen: false,
          dmHideTyping: false,
          dmRetainDeleted: false,
          dmExclude: [],
        },
      },
    },
  });

  assert.equal(sb.__RocketStealth.getEffectiveDmStealth().dmHideSeen, false);
  sb.__RocketStealth.setDmSessionOverride({ dmHideSeen: true, dmHideTyping: true });
  assert.equal(sb.__RocketStealth.getEffectiveDmStealth().dmHideSeen, true);
  assert.equal(sb.__RocketStealth.getEffectiveDmStealth().dmHideTyping, true);

  // Persisted update to dmHideSeen clears only dmHideSeen override
  sb.setSettings({
    accountId: 1,
    language: 'en',
    profile: {
      stealth: {
        dmHideSeen: true,
        dmHideTyping: false,
        dmRetainDeleted: false,
        dmExclude: [],
      },
    },
  });
  assert.equal(sb.__RocketStealth.getDmSessionOverrides().dmHideSeen, null);
  assert.equal(sb.__RocketStealth.getDmSessionOverrides().dmHideTyping, true);
});

test('cache caps enforce bounds and storeMediaKeys indexes media_id plus ws.onmessage observes pre-send messages', () => {
  const sb = loadStealthSandbox({
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          dmRetainDeleted: true,
        },
      },
    },
  });

  // Media cache cap <= 500 and media_id indexed
  const mediaItems = [];
  for (let i = 0; i < 520; i += 1) {
    mediaItems.push({
      media_id: `mid_${i}`,
      image_versions2: { candidates: [{ url: `https://scontent.cdninstagram.com/m_${i}.jpg`, width: 640, height: 640 }] },
    });
  }
  sb.__RocketStealth.ingestPayload({ items: mediaItems });
  assert.equal(sb.__RocketMediaCache.size, 500);
  assert.ok(sb.__RocketMediaCache.has('mid_519'));
  assert.ok(!sb.__RocketMediaCache.has('mid_0'));

  // Friendship cache cap <= 500
  const users = [];
  for (let i = 0; i < 520; i += 1) {
    users.push({ username: `user_${i}`, friendship_status: { followed_by: true, following: false } });
  }
  sb.__RocketStealth.ingestPayload({ users });
  assert.equal(sb.__RocketFriendshipCache.size, 500);

  // Blocked ad IDs cap <= 1000
  const ads = [];
  for (let i = 0; i < 1050; i += 1) {
    ads.push({ is_sponsored: true, ad_id: `ad_${i}` });
  }
  sb.__RocketStealth.ingestPayload({ items: ads });
  assert.equal(sb.__RocketBlockedAdIds.size, 1000);

  // DM history cap <= 500/thread and <= 2000 total
  for (let t = 0; t < 5; t += 1) {
    const tItems = [];
    for (let m = 0; m < 520; m += 1) {
      tItems.push({ item_id: `t${t}_m${m}`, username: `sender_${t}`, text: 'x', timestamp: '1700000000000' });
    }
    sb.__RocketStealth.ingestPayload({ thread_id: `thread_${t}`, items: tItems });
  }
  assert.equal(sb.__RocketStealth.getRetainedCacheSize(), 2000);

  // ws.onmessage observes incoming message even before any ws.send()
  const ws = new sb.WebSocket('wss://edge-chat.instagram.com/chat');
  ws.onmessage = () => {};
  ws._emitMessage(JSON.stringify({
    thread_id: 'pre_send_thread',
    items: [{ item_id: 'pre_send_m1', username: 'charlie', text: 'early', timestamp: '1700000000000' }],
  }));
  assert.equal(sb.__RocketStealth.getDmThreadUser('pre_send_thread'), 'charlie');
});

test('13-dm-stealth.js activates on /direct/* and windowKind=dm, renders retained badge without innerHTML', () => {
  const sb = loadStealthSandbox({
    pathname: '/direct/t/12345/',
    windowKind: 'dm',
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          storiesHideSeen: false,
          storiesExclude: [],
          dmHideSeen: false,
          dmHideTyping: false,
          dmRetainDeleted: true,
          dmExclude: [],
        },
      },
    },
  });
  const { doc } = loadDmStealthIntoSandbox(sb, { headerLink: '/alice/', headerText: 'alice' });

  assert.ok(sb.RocketCore.modules.dmStealth, 'dmStealth module registered');
  const pill = doc.querySelector('[data-rk-ui="dm-stealth"]');
  assert.ok(pill, 'DM stealth capsule rendered on /direct/*');

  // Fire rocket:dm-retained event and verify inline badge renders text safely
  sb.dispatchEvent(new sb.CustomEvent('rocket:dm-retained', {
    detail: { id: 'm9', threadId: '12345', sender: 'alice', text: '<img src=x onerror=alert(1)>', originalTs: 1700000000000 },
  }));
  const card = doc.querySelector('[data-rk-ui="dm-retained-card"]');
  assert.ok(card, 'retained DM badge card rendered');
  const collectText = (n) => {
    if (!n) return '';
    let out = n.textContent || '';
    for (const ch of n.children || []) out += ' ' + collectText(ch);
    return out;
  };
  const cardText = collectText(card);
  assert.ok(cardText.includes('Unsent · kept locally'));
  assert.ok(cardText.includes('<img src=x onerror=alert(1)>'));
});

test('self-echo message does not overwrite existing peer username or self-register in dmThreadUsers', () => {
  const sb = loadStealthSandbox({
    pathname: '/direct/t/55443322/',
    windowKind: 'dm',
    settings: {
      accountId: 1,
      language: 'en',
      profile: {
        stealth: {
          dmHideSeen: true,
          dmExclude: ['alice'],
        },
      },
    },
  });

  // 1. Existing peer mapping from collectDmThreadUsers must NOT be overwritten by a self-echo message.
  sb.__RocketStealth.ingestPayload({
    thread_id: '55443322',
    users: [{ username: 'Alice' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('55443322'), 'alice');

  sb.__RocketStealth.ingestPayload({
    thread_id: '55443322',
    items: [{ item_id: 'echo_1', username: 'me_account', text: 'hey alice!', timestamp: '1700000000000' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('55443322'), 'alice');

  // 2. When no peer mapping exists yet, a message from the active account's own username must NOT be registered.
  sb.__RocketAccounts = {
    current: 1,
    items: [{ id: 1, username: 'Me_Account' }],
  };
  sb.__RocketStealth.ingestPayload({
    thread_id: '77889900',
    items: [{ item_id: 'echo_2', username: 'me_account', text: 'self sent', timestamp: '1700000000000' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('77889900'), '');

  // 3. A message from a real peer on an unmapped thread still registers cleanly.
  sb.__RocketStealth.ingestPayload({
    thread_id: '77889900',
    items: [{ item_id: 'peer_1', username: 'Bob', text: 'hi!', timestamp: '1700000000000' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('77889900'), 'bob');

  // 4. Fallback via localStorage.getItem('rk-me') also blocks self-echo registration.
  delete sb.__RocketAccounts;
  sb.localStorage = { getItem: (k) => (k === 'rk-me' ? '@Me_Local' : null) };
  sb.__RocketStealth.ingestPayload({
    thread_id: '11223344',
    items: [{ item_id: 'echo_3', username: 'me_local', text: 'self via ls', timestamp: '1700000000000' }],
  });
  assert.equal(sb.__RocketStealth.getDmThreadUser('11223344'), '');
});
