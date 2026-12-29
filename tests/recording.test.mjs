import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const recorderPath = path.resolve(rootDir, 'src-tauri/overlay/17-call-recorder.js');

function createMockElement(tag = 'div') {
  const attrs = new Map();
  const listeners = new Map();
  const children = [];
  const dataset = {};
  const classSet = new Set();

  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: '',
    textContent: '',
    disabled: false,
    type: '',
    style: {
      cssText: '',
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    },
    dataset,
    children,
    parentElement: null,
    classList: {
      add(...names) { names.forEach((n) => classSet.add(n)); node.className = Array.from(classSet).join(' '); },
      remove(...names) { names.forEach((n) => classSet.delete(n)); node.className = Array.from(classSet).join(' '); },
      contains(name) { return classSet.has(name); },
      toggle(name, force) {
        const on = force === undefined ? !classSet.has(name) : !!force;
        if (on) classSet.add(name); else classSet.delete(name);
        node.className = Array.from(classSet).join(' ');
        return on;
      },
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'class') {
        node.className = String(v);
        classSet.clear();
        String(v).split(/\s+/).filter(Boolean).forEach((c) => classSet.add(c));
      }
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
        if (item) {
          node.appendChild(typeof item === 'string' ? { nodeType: 3, textContent: item } : item);
        }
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
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const list = listeners.get(evt.type) || [];
      for (const fn of list.slice()) fn(evt);
    },
    click() {
      node.dispatchEvent({ type: 'click', target: node, stopPropagation() {}, preventDefault() {} });
    },
    focus() {},
    querySelector(sel) {
      return node.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const found = [];
      const match = (n) => {
        if (!n || n.nodeType !== 1) return false;
        if (sel.startsWith('[data-rk-ui')) return n.getAttribute('data-rk-ui') !== null;
        if (sel.startsWith('.')) return String(n.className || '').split(/\s+/).includes(sel.slice(1));
        if (sel.startsWith('#')) return n.id === sel.slice(1);
        return n.tagName === sel.toUpperCase();
      };
      const walk = (n) => {
        for (const c of n.children || []) {
          if (match(c)) found.push(c);
          walk(c);
        }
      };
      walk(node);
      return found;
    },
    closest() { return null; },
  };
  return node;
}

function findAllText(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent || '';
  const self = node.textContent || '';
  const kids = (node.children || []).map(findAllText).join(' ');
  return `${self} ${kids}`.trim();
}

function findButtonByText(root, label) {
  const buttons = root.querySelectorAll('button');
  return buttons.find((b) => findAllText(b).toLowerCase().includes(label.toLowerCase())) || null;
}

function createFakeEl(document) {
  return (tag, attrs, ...children) => {
    const node = document.createElement(tag);
    if (typeof attrs === 'string') {
      node.className = attrs;
    } else if (attrs && typeof attrs === 'object') {
      for (const [key, val] of Object.entries(attrs)) {
        if (val == null || val === false) continue;
        if (key === 'className' || key === 'class') node.className = String(val);
        else if (key === 'text' || key === 'textContent') node.textContent = String(val);
        else if (key === 'style') {
          if (typeof val === 'string') node.style.cssText = val;
          else Object.assign(node.style, val);
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (val === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    const appendNorm = (child) => {
      if (child == null || child === false) return;
      if (Array.isArray(child)) child.forEach(appendNorm);
      else if (typeof child === 'object' && child.nodeType) node.appendChild(child);
      else node.appendChild(document.createTextNode(String(child)));
    };
    children.forEach(appendNorm);
    return node;
  };
}

function loadRecorderSandbox({ invokeImpl, isTypeSupportedImpl, hasRtc = true } = {}) {
  const src = fs.readFileSync(recorderPath, 'utf8');
  const invoked = [];
  const toasts = [];
  const winListeners = new Map();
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
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  class FakeRTCPeerConnection {
    constructor(config) {
      this.config = config;
      this.connectionState = 'connected';
      this.iceConnectionState = 'connected';
      this._listeners = new Map();
      this.sentTracks = [];
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    emit(type, evt) {
      const list = this._listeners.get(type) || [];
      for (const fn of list.slice()) fn(evt);
    }
    addTrack(track) {
      this.sentTracks.push(track);
      return { track };
    }
    static generateCertificate() {
      return Promise.resolve({ cert: true });
    }
  }
  FakeRTCPeerConnection.CUSTOM_STATIC = 'keep-me';

  const recorderInstances = [];
  class FakeMediaRecorder {
    constructor(stream, opts) {
      this.stream = stream;
      this.opts = opts;
      this.state = 'inactive';
      this.ondataavailable = null;
      this.onstop = null;
      this.onerror = null;
      recorderInstances.push(this);
    }
    start(timeslice) {
      this.state = 'recording';
      this.timeslice = timeslice;
    }
    stop() {
      if (this.state === 'inactive') return;
      this.state = 'inactive';
      if (typeof this.onstop === 'function') this.onstop();
    }
    emitChunk(bytes) {
      const data = {
        size: bytes.byteLength,
        arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      };
      if (typeof this.ondataavailable === 'function') this.ondataavailable({ data });
    }
    static isTypeSupported(mime) {
      return typeof isTypeSupportedImpl === 'function'
        ? isTypeSupportedImpl(mime)
        : mime === 'video/webm;codecs=vp8,opus' || mime === 'audio/webm;codecs=opus';
    }
  }

  class FakeMediaStream {
    constructor(tracks = []) {
      this.tracks = Array.from(tracks);
    }
    getTracks() { return this.tracks; }
  }

  const sandbox = {
    console,
    URL,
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
    ArrayBuffer,
    Uint8Array,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    location: { hostname: 'www.instagram.com', pathname: '/direct/t/12345/', href: 'https://www.instagram.com/direct/t/12345/' },
    document,
    navigator: { mediaDevices: {} },
    MediaStream: FakeMediaStream,
    MediaRecorder: FakeMediaRecorder,
    RTCPeerConnection: hasRtc ? FakeRTCPeerConnection : undefined,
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
    ACCOUNT_ID: 2,
    RocketCore: {
      accountId: 2,
      windowKind: 'main',
      modules: {},
      registerOwnedRoot: () => {},
      unregisterOwnedRoot: () => {},
      __RocketStealth: null,
    },
    ipc: {
      hasTauri: () => true,
      invoke: async (cmd, args) => {
        invoked.push({ cmd, args });
        if (typeof invokeImpl === 'function') return invokeImpl(cmd, args);
        if (cmd === 'start_call_recording') return 'call-2-100-0';
        if (cmd === 'append_call_recording_chunk') return 42;
        if (cmd === 'finish_call_recording') return args.cancel ? null : { id: args.sessionId };
        return null;
      },
    },
    el: createFakeEl(document),
    icon: (name) => createMockElement(`svg-${name}`),
    injectStyle: () => {},
    toast: (msg, kind) => { toasts.push({ msg, kind }); },
    settingsSync: { t: (k) => k, get: () => ({}) },
    window: null,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.__RocketStealth = {
    getDmThreadUser: (tid) => (tid === '12345' ? 'alice' : ''),
  };

  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: '17-call-recorder.js' });

  return {
    window: sandbox,
    document,
    body,
    invoked,
    toasts,
    winListeners,
    recorderInstances,
    OrigRTCPeerConnection: FakeRTCPeerConnection,
    R: sandbox.__RocketRecorder,
  };
}

function makeFakeTrack(kind, readyState = 'live') {
  const listeners = new Map();
  return {
    kind,
    readyState,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    end() {
      this.readyState = 'ended';
      for (const fn of listeners.get('ended') || []) fn({ type: 'ended', target: this });
    },
  };
}

test('pickRecorderMimeType respects preference order and returns null when none supported', () => {
  const { R } = loadRecorderSandbox();
  assert.ok(R && typeof R.pickRecorderMimeType === 'function');

  assert.equal(
    R.pickRecorderMimeType('video', () => true),
    'video/webm;codecs=vp8,opus',
  );
  assert.equal(
    R.pickRecorderMimeType('video', (t) => t === 'video/webm' || t === 'video/mp4'),
    'video/webm',
  );
  assert.equal(
    R.pickRecorderMimeType('video', (t) => t === 'audio/webm;codecs=opus' || t === 'video/mp4'),
    'video/mp4',
  );
  assert.equal(
    R.pickRecorderMimeType('video', (t) => t === 'audio/webm;codecs=opus'),
    'audio/webm;codecs=opus',
  );
  assert.equal(
    R.pickRecorderMimeType('audio', () => true),
    'audio/webm;codecs=opus',
  );
  assert.equal(
    R.pickRecorderMimeType('audio', (t) => t === 'audio/webm' || t === 'audio/mp4'),
    'audio/webm',
  );
  assert.equal(
    R.pickRecorderMimeType('audio', (t) => t === 'audio/mp4'),
    'audio/mp4',
  );
  assert.equal(
    R.pickRecorderMimeType('audio', (t) => t === 'video/webm'),
    null,
  );
  assert.equal(R.pickRecorderMimeType('video', () => false), null);
  assert.equal(R.pickRecorderMimeType('audio', () => false), null);
});

test('uint8ToBase64 round-trips empty, ASCII, full 0..255 binary, and large arrays without Buffer', () => {
  const { R } = loadRecorderSandbox();
  assert.ok(typeof R.uint8ToBase64 === 'function');

  // Empty
  assert.equal(R.uint8ToBase64(new Uint8Array(0)), '');

  // All padding remainders
  for (const s of ['f', 'fo', 'foo', 'foob', 'fooba', 'foobar', 'hello world']) {
    const bytes = new Uint8Array(Buffer.from(s, 'utf8'));
    assert.equal(R.uint8ToBase64(bytes), Buffer.from(bytes).toString('base64'));
  }

  // Every byte value 0..255
  const allBytes = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) allBytes[i] = i;
  const b64All = R.uint8ToBase64(allBytes);
  assert.equal(b64All, Buffer.from(allBytes).toString('base64'));
  assert.deepEqual(new Uint8Array(Buffer.from(b64All, 'base64')), allBytes);

  // Large 256 KiB payload (must not blow call stack)
  const big = new Uint8Array(256 * 1024);
  for (let i = 0; i < big.length; i += 1) big[i] = (i * 31 + 17) & 0xff;
  assert.equal(R.uint8ToBase64(big), Buffer.from(big).toString('base64'));

  // ArrayBuffer input
  assert.equal(R.uint8ToBase64(allBytes.buffer), b64All);
});

test('splitChunkSlices keeps raw slices <= 1.5 MiB so decoded base64 stays strictly under 2 MiB', () => {
  const { R } = loadRecorderSandbox();
  assert.ok(typeof R.splitChunkSlices === 'function');

  const TWO_MIB = 2 * 1024 * 1024;
  const ONE_HALF_MIB = Math.floor(1.5 * 1024 * 1024);

  assert.equal(R.splitChunkSlices(new Uint8Array(0)).length, 0);

  const small = new Uint8Array(100);
  small.fill(7);
  const smallSlices = R.splitChunkSlices(small);
  assert.equal(smallSlices.length, 1);
  assert.equal(smallSlices[0].byteLength, 100);

  // 3.7 MiB payload -> 3 slices, each <= 1.5 MiB and decoded base64 < 2 MiB
  const largeLen = Math.floor(3.7 * 1024 * 1024);
  const large = new Uint8Array(largeLen);
  for (let i = 0; i < large.length; i += 1) large[i] = i & 0xff;
  const slices = R.splitChunkSlices(large);
  assert.equal(slices.length, 3);

  let reconstructed = 0;
  for (const slice of slices) {
    assert.ok(slice.byteLength <= ONE_HALF_MIB);
    assert.ok(slice.byteLength < TWO_MIB);
    const b64 = R.uint8ToBase64(slice);
    const decoded = Buffer.from(b64, 'base64');
    assert.ok(decoded.byteLength < TWO_MIB);
    assert.equal(decoded.byteLength, slice.byteLength);
    reconstructed += slice.byteLength;
  }
  assert.equal(reconstructed, largeLen);
});

test('detectCallKind returns video only when a live video track is present', () => {
  const { R } = loadRecorderSandbox();
  assert.equal(R.detectCallKind([]), 'audio');
  assert.equal(R.detectCallKind([makeFakeTrack('audio', 'live')]), 'audio');
  assert.equal(R.detectCallKind([makeFakeTrack('video', 'ended'), makeFakeTrack('audio', 'live')]), 'audio');
  assert.equal(R.detectCallKind([makeFakeTrack('video', 'live')]), 'video');
  assert.equal(R.detectCallKind([makeFakeTrack('audio', 'live'), makeFakeTrack('video', 'live')]), 'video');
});

test('formatDuration formats MM:SS and H:MM:SS cleanly', () => {
  const { R } = loadRecorderSandbox();
  assert.equal(R.formatDuration(0), '00:00');
  assert.equal(R.formatDuration(5), '00:05');
  assert.equal(R.formatDuration(65), '01:05');
  assert.equal(R.formatDuration(3599), '59:59');
  assert.equal(R.formatDuration(3600), '1:00:00');
  assert.equal(R.formatDuration(3661), '1:01:01');
  assert.equal(R.formatDuration(-10), '00:00');
  assert.equal(R.formatDuration(Number.NaN), '00:00');
  assert.equal(R.formatDuration(12.9), '00:12');
});

test('RTCPeerConnection hook preserves prototype/statics and gates recording behind consent dialog', async () => {
  const ctx = loadRecorderSandbox();
  const { window: win, body, invoked, recorderInstances, OrigRTCPeerConnection } = ctx;

  // Prototype & static props preserved
  assert.equal(win.RTCPeerConnection.prototype, OrigRTCPeerConnection.prototype);
  assert.equal(win.RTCPeerConnection.CUSTOM_STATIC, 'keep-me');
  assert.equal(typeof win.RTCPeerConnection.generateCertificate, 'function');

  const pc = new win.RTCPeerConnection({ iceServers: [] });
  assert.ok(pc instanceof OrigRTCPeerConnection);

  // Remote track triggers floating pill with data-rk-ui="1"
  const vTrack = makeFakeTrack('video', 'live');
  pc.emit('track', { track: vTrack, streams: [] });
  const pill = body.querySelectorAll('[data-rk-ui]').find((n) => n.getAttribute('data-rk-ui') === '1');
  assert.ok(pill, 'Expected floating call recorder pill to appear');

  // Clicking Record MUST show consent modal and NOT invoke start_call_recording yet
  const recBtn = findButtonByText(pill, 'Record');
  assert.ok(recBtn, 'Expected Record button inside pill');
  recBtn.click();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(invoked.filter((c) => c.cmd === 'start_call_recording').length, 0, 'Must NOT start before consent');
  const dialog = body.querySelectorAll('[data-rk-ui]').find((n) => n.getAttribute('role') === 'dialog');
  assert.ok(dialog, 'Expected consent dialog');
  assert.match(findAllText(dialog).toLowerCase(), /consent/);

  // Confirming starts recording
  const startBtn = findButtonByText(dialog, 'Start recording');
  assert.ok(startBtn, 'Expected Start recording button');
  startBtn.click();
  await new Promise((r) => setTimeout(r, 20));

  const startCalls = invoked.filter((c) => c.cmd === 'start_call_recording');
  assert.equal(startCalls.length, 1);
  assert.equal(startCalls[0].args.accountId, 2);
  assert.equal(startCalls[0].args.peer, 'alice');
  assert.equal(startCalls[0].args.kind, 'video');
  assert.equal(startCalls[0].args.mimeType, 'video/webm;codecs=vp8,opus');
  assert.equal(recorderInstances.length, 1);
  assert.equal(recorderInstances[0].timeslice, 2000);

  // Emit a chunk -> serial append_call_recording_chunk
  const chunkBytes = new Uint8Array([1, 2, 3, 4, 5]);
  recorderInstances[0].emitChunk(chunkBytes);
  await new Promise((r) => setTimeout(r, 20));

  const appendCalls = invoked.filter((c) => c.cmd === 'append_call_recording_chunk');
  assert.equal(appendCalls.length, 1);
  assert.equal(appendCalls[0].args.accountId, 2);
  assert.equal(appendCalls[0].args.sessionId, 'call-2-100-0');
  assert.equal(appendCalls[0].args.dataBase64, Buffer.from(chunkBytes).toString('base64'));

  // Stop & Save -> finish_call_recording with cancel: false
  const stopBtn = findButtonByText(pill, 'Stop');
  assert.ok(stopBtn, 'Expected Stop & Save button');
  stopBtn.click();
  await new Promise((r) => setTimeout(r, 20));

  const finishCalls = invoked.filter((c) => c.cmd === 'finish_call_recording');
  assert.equal(finishCalls.length, 1);
  assert.equal(finishCalls[0].args.accountId, 2);
  assert.equal(finishCalls[0].args.sessionId, 'call-2-100-0');
  assert.equal(finishCalls[0].args.cancel, false);
});

test('17-call-recorder.js has zero dangerous DOM/eval/Buffer patterns', () => {
  const src = fs.readFileSync(recorderPath, 'utf8');
  assert.equal(/\beval\s*\(/.test(src), false, 'no eval(');
  assert.equal(/\bnew\s+Function\b/.test(src), false, 'no new Function');
  assert.equal(/\.innerHTML\s*=/.test(src), false, 'no .innerHTML =');
  assert.equal(/\bouterHTML\b/.test(src), false, 'no outerHTML');
  assert.equal(/\bonclick\s*=/i.test(src), false, 'no inline onclick=');
  assert.equal(/\bBuffer\./.test(src), false, 'no Buffer dependency');
  assert.ok(src.trimStart().startsWith('{'), 'must be block-scoped inside shared IIFE');
});
