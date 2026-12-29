(function () {
  'use strict';

  var I18n = window.RocketI18n;

  var MEDIA_TYPES = ['post', 'reel', 'story', 'dm'];
  var STATUS_LIST = ['queued', 'active', 'done', 'failed'];
  var WATCH_INTERVALS = [10, 15, 30, 60, 180, 360, 720, 1440];
  var IMAGE_EXTS = { jpg: 1, jpeg: 1, png: 1, webp: 1, gif: 1, avif: 1, bmp: 1 };
  var VIDEO_EXTS = { mp4: 1, mov: 1, webm: 1, m4v: 1, mkv: 1 };

  var LABELS = {
    en: {
      subtitle: 'Account {n}',
      statusQueued: 'Queued',
      typePost: 'Post',
      typeReel: 'Reel',
      typeStory: 'Story',
      typeDm: 'DM',
      searchDownloads: 'Search author, URL, or path...',
      searchDms: 'Search sender, thread, or message...',
      selectAll: 'Select all',
      selectedCount: '{count} selected',
      itemCount: '{count} items',
      clearCompletedTitle: 'Clear completed downloads?',
      clearCompletedBody: 'Removes completed entries from download history. Downloaded files on disk are kept.',
      clearCompletedDone: 'Cleared completed downloads',
      retryAllFailedDone: 'Retrying {count} failed downloads',
      noFailedToRetry: 'No failed downloads to retry',
      retryStarted: 'Retry queued',
      deleteTitle: 'Delete download?',
      deleteBody: 'Remove this download entry from history.',
      deleteFileAlso: 'Also delete file from disk',
      bulkDeleteTitle: 'Delete {count} downloads?',
      bulkDeleteBody: 'Remove the selected download entries from history.',
      deletedDone: 'Deleted',
      bulkDeletedDone: 'Deleted {count} downloads',
      revealMissing: 'File path is not available yet',
      invalidUrl: 'URL is not a valid https:// link',
      copyText: 'Copy',
      copyEmpty: 'Nothing to copy',
      unsentKeptLocally: 'Unsent · kept locally',
      threadLabel: 'Thread: {id}',
      mediaUnavailable: 'Media unavailable',
      mediaVideo: 'Video',
      deleteDmTitle: 'Delete retained DM?',
      deleteDmBody: 'Permanently removes this locally kept message and its cached media files.',
      clearAccountHint: 'Select a specific account (1–9) to clear its retained DMs.',
      clearAccountTitle: 'Clear retained DMs for Account {n}?',
      clearAccountBody: 'All locally kept unsent messages and cached media for Account {n} will be permanently deleted.',
      clearAccountDone: 'Cleared retained DMs for Account {n}',
      emptyFilteredDownloads: 'No downloads match the current filters.',
      emptyFilteredDms: 'No retained messages match the current filters.',
      emptyDmNoText: '(No text content)',
      bytesUnknown: '{done}',
      bytesRatio: '{done} / {total}',
      cancel: 'Cancel',
      confirm: 'Confirm',
      loadFailed: 'Could not load data from desktop backend.',
      refresh: 'Refresh',
      openExternalHint: 'Source URL',
    },
    vi: {
      subtitle: 'Tài khoản {n}',
      statusQueued: 'Đang chờ',
      typePost: 'Bài viết',
      typeReel: 'Reel',
      typeStory: 'Tin',
      typeDm: 'DM',
      searchDownloads: 'Tìm tác giả, liên kết hoặc đường dẫn...',
      searchDms: 'Tìm người gửi, hội thoại hoặc nội dung...',
      selectAll: 'Chọn tất cả',
      selectedCount: 'Đã chọn {count}',
      itemCount: '{count} mục',
      clearCompletedTitle: 'Xóa các mục hoàn tất?',
      clearCompletedBody: 'Chỉ xóa khỏi lịch sử tải xuống. Các tệp đã lưu trên ổ đĩa sẽ được giữ nguyên.',
      clearCompletedDone: 'Đã xóa các mục hoàn tất',
      retryAllFailedDone: 'Đang thử lại {count} mục lỗi',
      noFailedToRetry: 'Không có mục lỗi để thử lại',
      retryStarted: 'Đã đưa vào hàng đợi thử lại',
      deleteTitle: 'Xóa mục tải xuống?',
      deleteBody: 'Xóa mục này khỏi lịch sử tải xuống.',
      deleteFileAlso: 'Xóa luôn tệp trên ổ đĩa',
      bulkDeleteTitle: 'Xóa {count} mục tải xuống?',
      bulkDeleteBody: 'Xóa các mục đã chọn khỏi lịch sử tải xuống.',
      deletedDone: 'Đã xóa',
      bulkDeletedDone: 'Đã xóa {count} mục tải xuống',
      revealMissing: 'Chưa có đường dẫn tệp',
      invalidUrl: 'Liên kết không phải https:// hợp lệ',
      copyText: 'Sao chép',
      copyEmpty: 'Không có nội dung để sao chép',
      unsentKeptLocally: 'Đã thu hồi · lưu cục bộ',
      threadLabel: 'Hội thoại: {id}',
      mediaUnavailable: 'Không có media',
      mediaVideo: 'Video',
      deleteDmTitle: 'Xóa tin nhắn đã lưu?',
      deleteDmBody: 'Xóa vĩnh viễn tin nhắn lưu cục bộ này cùng các tệp media đính kèm.',
      clearAccountHint: 'Chọn một tài khoản cụ thể (1–9) để xóa tin nhắn đã lưu.',
      clearAccountTitle: 'Xóa tin nhắn đã lưu của Tài khoản {n}?',
      clearAccountBody: 'Tất cả tin nhắn thu hồi và media đã lưu cục bộ của Tài khoản {n} sẽ bị xóa vĩnh viễn.',
      clearAccountDone: 'Đã xóa tin nhắn đã lưu của Tài khoản {n}',
      emptyFilteredDownloads: 'Không có tệp tải xuống nào khớp bộ lọc.',
      emptyFilteredDms: 'Không có tin nhắn nào khớp bộ lọc.',
      emptyDmNoText: '(Không có văn bản)',
      bytesUnknown: '{done}',
      bytesRatio: '{done} / {total}',
      cancel: 'Hủy',
      confirm: 'Xác nhận',
      loadFailed: 'Không thể tải dữ liệu từ ứng dụng.',
      refresh: 'Làm mới',
      openExternalHint: 'Liên kết gốc',
    },
  };

  var state = {
    openerAccountId: 1,
    activeTab: 'downloads',
    language: 'en',
    appearance: null,
    platform: { os: 'windows', modKey: 'Ctrl+', altKey: 'Alt+' },
    dlFilter: {
      accountId: null,
      mediaType: '',
      status: '',
      query: '',
    },
    dmFilter: {
      accountId: null,
      query: '',
    },
    recFilter: {
      accountId: null,
      query: '',
    },
    downloads: [],
    selectedDownloadIds: {},
    retainedDms: [],
    watchProfiles: [],
    callRecordings: [],
    remuxingIds: {},
    watchForm: {
      id: null,
      username: '',
      accountId: 1,
      intervalMins: 60,
      includePosts: true,
      includeReels: true,
      includeStories: false,
    },
    dlNodes: {},
    dmNodes: {},
    dlSearchTimer: null,
    dmSearchTimer: null,
    recSearchTimer: null,
    dlLoadSeq: 0,
    dmLoadSeq: 0,
    watchLoadSeq: 0,
    recLoadSeq: 0,
    initialized: false,
  };

  function getTauriCore() {
    return (window.__TAURI__ && window.__TAURI__.core) ? window.__TAURI__.core : null;
  }

  function getTauriListen() {
    if (window.__TAURI__ && window.__TAURI__.event && typeof window.__TAURI__.event.listen === 'function') {
      return window.__TAURI__.event.listen;
    }
    return null;
  }

  function invoke(cmd, args) {
    var core = getTauriCore();
    if (!core || typeof core.invoke !== 'function') {
      return Promise.reject(new Error('Tauri IPC unavailable'));
    }
    return core.invoke(cmd, args || {});
  }

  function safeAssetUrl(filePath) {
    if (typeof filePath !== 'string') return null;
    var trimmed = filePath.trim();
    if (!trimmed) return null;
    var core = getTauriCore();
    if (!core || typeof core.convertFileSrc !== 'function') return null;
    try {
      var converted = core.convertFileSrc(trimmed);
      if (typeof converted !== 'string') return null;
      if (
        converted.indexOf('asset://') === 0 ||
        converted.indexOf('http://asset.localhost/') === 0 ||
        converted.indexOf('https://asset.localhost/') === 0
      ) {
        return converted;
      }
      return null;
    } catch (_err) {
      return null;
    }
  }

  function safeExternalUrl(raw) {
    if (typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        return parsed.href;
      }
      return null;
    } catch (_err) {
      return null;
    }
  }

  function lang() {
    return state.language === 'vi' ? 'vi' : 'en';
  }

  function tr(key, vars) {
    return I18n ? I18n.t(lang(), key, vars) : key;
  }

  function lb(key, vars) {
    var table = LABELS[lang()] || LABELS.en;
    var val = Object.prototype.hasOwnProperty.call(table, key)
      ? table[key]
      : (Object.prototype.hasOwnProperty.call(LABELS.en, key) ? LABELS.en[key] : key);
    if (vars && typeof vars === 'object') {
      val = String(val).replace(/\{(\w+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
      });
    }
    return val;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach(function (dk) {
            node.dataset[dk] = String(v[dk]);
          });
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden' || k === 'controls') {
          node[k] = Boolean(v);
        } else if (k === 'value') {
          node.value = String(v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function svgIcon(name, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 20));
    svg.setAttribute('height', String(size || 20));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    var shapes = {
      image: [
        ['rect', { x: 3, y: 5, width: 18, height: 14, rx: 2.5 }],
        ['circle', { cx: 8.5, cy: 10, r: 1.5 }],
        ['path', { d: 'M21 15l-5-5L5 19' }],
      ],
      video: [
        ['rect', { x: 3, y: 6, width: 13, height: 12, rx: 2.5 }],
        ['path', { d: 'M16 10l5-3v10l-5-3z' }],
      ],
      file: [
        ['path', { d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z' }],
        ['path', { d: 'M14 3v5h5' }],
      ],
      download: [
        ['path', { d: 'M12 4v11' }],
        ['path', { d: 'M7 10l5 5 5-5' }],
        ['path', { d: 'M4 19h16' }],
      ],
      folder: [
        ['path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
      ],
      trash: [
        ['path', { d: 'M4 7h16' }],
        ['path', { d: 'M10 11v6' }],
        ['path', { d: 'M14 11v6' }],
        ['path', { d: 'M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12' }],
        ['path', { d: 'M9 7V4h6v3' }],
      ],
    };

    (shapes[name] || shapes.file).forEach(function (entry) {
      var child = document.createElementNS(ns, entry[0]);
      Object.keys(entry[1]).forEach(function (attr) {
        child.setAttribute(attr, String(entry[1][attr]));
      });
      svg.appendChild(child);
    });
    return svg;
  }

  function isValidHex(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function hexToSoftRgba(hex, alpha) {
    var clean = hex.replace('#', '');
    var r = parseInt(clean.slice(0, 2), 16);
    var g = parseInt(clean.slice(2, 4), 16);
    var b = parseInt(clean.slice(4, 6), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function applyTheme(appearance) {
    if (!appearance) return;
    state.appearance = appearance;
    var root = document.documentElement;
    var theme = appearance.theme || 'oled';
    if (theme === 'system') {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else if (theme === 'light' || theme === 'dark' || theme === 'oled') {
      root.setAttribute('data-theme', theme);
    } else {
      root.setAttribute('data-theme', 'oled');
    }

    if (isValidHex(appearance.accent)) {
      root.style.setProperty('--rk-accent', appearance.accent);
      root.style.setProperty('--rk-accent-hover', appearance.accent);
      root.style.setProperty('--rk-accent-soft', hexToSoftRgba(appearance.accent, 0.2));
    }

    var scale = Math.max(90, Math.min(125, Number(appearance.fontScale) || 100));
    root.style.setProperty('--rk-scale', String(scale / 100));

    var fam = String(appearance.fontFamily || 'system').trim();
    if (!fam || fam.toLowerCase() === 'system') {
      root.style.removeProperty('--rk-active-font');
    } else if (fam === 'Inter') {
      root.style.setProperty('--rk-active-font', '"Inter", var(--rk-font-sans)');
    } else if (fam === 'JetBrains Mono') {
      root.style.setProperty('--rk-active-font', '"JetBrains Mono", var(--rk-font-mono)');
    } else {
      var safeFam = fam.replace(/["'\\;{}]/g, '');
      root.style.setProperty('--rk-active-font', '"' + safeFam + '", var(--rk-font-sans)');
    }
  }

  function normalizeSection(raw) {
    var s = String(raw || '').toLowerCase().trim();
    if (s === 'retained-dms' || s === 'retained_dms' || s === 'retained' || s === 'dms') {
      return 'retained-dms';
    }
    if (s === 'watch-profiles' || s === 'watch_profiles' || s === 'watch') {
      return 'watch-profiles';
    }
    if (s === 'call-recordings' || s === 'call_recordings' || s === 'recordings') {
      return 'call-recordings';
    }
    return 'downloads';
  }

  function readQueryContext() {
    var params = new URLSearchParams(window.location.search);
    var rawAcct = params.get('account') || window.__ROCKET_ACCOUNT_ID || '1';
    var acct = parseInt(rawAcct, 10);
    if (isNaN(acct) || acct < 1 || acct > 9) acct = 1;
    var rawSec = params.get('section') || window.__ROCKET_UTILITY_SECTION || 'downloads';
    return {
      accountId: acct,
      section: normalizeSection(rawSec),
    };
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function formatTimestamp(ts) {
    var n = Number(ts) || 0;
    if (n <= 0) return '—';
    try {
      var d = new Date(n);
      if (isNaN(d.getTime())) return '—';
      return new Intl.DateTimeFormat(lang() === 'vi' ? 'vi-VN' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    } catch (_err) {
      return '—';
    }
  }

  function fileExtension(filePath) {
    if (typeof filePath !== 'string') return '';
    var clean = filePath.split('?')[0].split('#')[0];
    var slash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
    var base = slash >= 0 ? clean.slice(slash + 1) : clean;
    var dot = base.lastIndexOf('.');
    if (dot < 0 || dot === base.length - 1) return '';
    return base.slice(dot + 1).toLowerCase();
  }

  function fileName(filePath) {
    if (typeof filePath !== 'string') return '';
    var slash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    return slash >= 0 ? filePath.slice(slash + 1) : filePath;
  }

  function isImagePath(filePath) {
    return Boolean(IMAGE_EXTS[fileExtension(filePath)]);
  }

  function isVideoPath(filePath) {
    return Boolean(VIDEO_EXTS[fileExtension(filePath)]);
  }

  function statusLabel(status) {
    var s = String(status || 'queued').toLowerCase();
    if (s === 'active') return tr('downloads.status_active');
    if (s === 'done') return tr('downloads.status_done');
    if (s === 'failed') return tr('downloads.status_failed');
    return lb('statusQueued');
  }

  function statusClass(status) {
    var s = String(status || 'queued').toLowerCase();
    if (s === 'active') return 'rk-badge rk-status-active';
    if (s === 'done') return 'rk-badge rk-status-done';
    if (s === 'failed') return 'rk-badge rk-status-failed';
    return 'rk-badge rk-status-queued';
  }

  function typeLabel(mediaType) {
    var t = String(mediaType || '').toLowerCase();
    if (t === 'post') return lb('typePost');
    if (t === 'reel') return lb('typeReel');
    if (t === 'story') return lb('typeStory');
    if (t === 'dm') return lb('typeDm');
    return t || '—';
  }

  function showToast(msg, isError) {
    var host = document.getElementById('toast-host');
    if (!host) return;
    var node = el('div', { className: 'rk-toast' + (isError ? ' is-error' : ''), text: msg });
    host.appendChild(node);
    window.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 2800);
  }

  function copyToClipboard(text) {
    var str = String(text || '');
    if (!str) {
      showToast(lb('copyEmpty'), true);
      return Promise.resolve(false);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str)
        .then(function () {
          showToast(tr('toast.copied'));
          return true;
        })
        .catch(function () {
          return legacyCopy(str);
        });
    }
    return Promise.resolve(legacyCopy(str));
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (ok) {
      showToast(tr('toast.copied'));
    } else {
      showToast(lb('copyEmpty'), true);
    }
    return ok;
  }

  function closeModal() {
    var backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  function openConfirmModal(opts) {
    var backdrop = document.getElementById('modal-backdrop');
    var titleEl = document.getElementById('modal-title');
    var bodyEl = document.getElementById('modal-body');
    var extraEl = document.getElementById('modal-extra');
    var actionsEl = document.getElementById('modal-actions');

    titleEl.textContent = opts.title || '';
    bodyEl.textContent = opts.body || '';
    extraEl.textContent = '';
    actionsEl.textContent = '';

    if (opts.extra) extraEl.appendChild(opts.extra);

    var cancelBtn = el('button', {
      type: 'button',
      className: 'rk-btn',
      text: opts.cancelText || lb('cancel'),
      onClick: closeModal,
    });
    var okBtn = el('button', {
      type: 'button',
      className: 'rk-btn ' + (opts.destructive ? 'rk-btn-danger' : 'rk-btn-primary'),
      text: opts.confirmText || lb('confirm'),
      onClick: function () {
        if (opts.onConfirm) {
          var res = opts.onConfirm();
          if (res === false) return;
        }
        closeModal();
      },
    });
    actionsEl.appendChild(cancelBtn);
    actionsEl.appendChild(okBtn);
    backdrop.hidden = false;
    cancelBtn.focus();
  }

  function buildDownloadFilterPayload() {
    var f = {};
    if (state.dlFilter.accountId !== null) f.accountId = state.dlFilter.accountId;
    if (state.dlFilter.mediaType) f.mediaType = state.dlFilter.mediaType;
    if (state.dlFilter.status) f.status = state.dlFilter.status;
    var q = state.dlFilter.query.trim();
    if (q) f.query = q;
    return f;
  }

  function matchesDownloadFilter(rec) {
    if (!rec) return false;
    if (state.dlFilter.accountId !== null && Number(rec.accountId) !== state.dlFilter.accountId) {
      return false;
    }
    if (state.dlFilter.mediaType && String(rec.mediaType || '').toLowerCase() !== state.dlFilter.mediaType) {
      return false;
    }
    if (state.dlFilter.status && String(rec.status || '').toLowerCase() !== state.dlFilter.status) {
      return false;
    }
    var q = state.dlFilter.query.trim().toLowerCase();
    if (q) {
      var hay = [rec.author, rec.url, rec.filePath, rec.id].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function matchesDmFilter(rec) {
    if (!rec) return false;
    if (state.dmFilter.accountId !== null && Number(rec.accountId) !== state.dmFilter.accountId) {
      return false;
    }
    var q = state.dmFilter.query.trim().toLowerCase();
    if (q) {
      var hay = [rec.sender, rec.text, rec.threadId, rec.id].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function fetchDownloads() {
    var seq = ++state.dlLoadSeq;
    return invoke('list_downloads', { filter: buildDownloadFilterPayload() })
      .then(function (list) {
        if (seq !== state.dlLoadSeq) return;
        state.downloads = Array.isArray(list) ? list : [];
        pruneDownloadSelection();
        if (state.activeTab === 'downloads') renderDownloadList();
      })
      .catch(function (err) {
        if (seq !== state.dlLoadSeq) return;
        showToast(String(err || lb('loadFailed')), true);
      });
  }

  function fetchRetainedDms() {
    var seq = ++state.dmLoadSeq;
    var args = {};
    if (state.dmFilter.accountId !== null) args.accountId = state.dmFilter.accountId;
    var q = state.dmFilter.query.trim();
    if (q) args.query = q;
    return invoke('list_retained_dms', args)
      .then(function (list) {
        if (seq !== state.dmLoadSeq) return;
        state.retainedDms = Array.isArray(list) ? list : [];
        if (state.activeTab === 'retained-dms') renderDmList();
      })
      .catch(function (err) {
        if (seq !== state.dmLoadSeq) return;
        showToast(String(err || lb('loadFailed')), true);
      });
  }

  function pruneDownloadSelection() {
    var valid = {};
    state.downloads.forEach(function (rec) {
      if (rec && rec.id) valid[rec.id] = true;
    });
    Object.keys(state.selectedDownloadIds).forEach(function (id) {
      if (!valid[id]) delete state.selectedDownloadIds[id];
    });
  }

  function selectedIds() {
    return Object.keys(state.selectedDownloadIds).filter(function (id) {
      return Boolean(state.selectedDownloadIds[id]);
    });
  }

  function updateHeader() {
    document.documentElement.lang = lang();
    document.title = tr('downloads.title');
    var titleEl = document.getElementById('brand-title');
    var subEl = document.getElementById('brand-sub');
    if (titleEl) titleEl.textContent = tr('downloads.title');
    if (subEl) subEl.textContent = lb('subtitle', { n: state.openerAccountId });

    var dlTab = document.getElementById('tab-downloads');
    var dmTab = document.getElementById('tab-retained');
    var watchTab = document.getElementById('tab-watch');
    if (dlTab) {
      dlTab.textContent = tr('downloads.tab_downloads');
      var dlActive = state.activeTab === 'downloads';
      dlTab.classList.toggle('is-active', dlActive);
      dlTab.setAttribute('aria-selected', dlActive ? 'true' : 'false');
    }
    if (dmTab) {
      dmTab.textContent = tr('downloads.tab_retained');
      var dmActive = state.activeTab === 'retained-dms';
      dmTab.classList.toggle('is-active', dmActive);
      dmTab.setAttribute('aria-selected', dmActive ? 'true' : 'false');
    }
    if (watchTab) {
      watchTab.textContent = tr('downloads.tab_watch');
      var watchActive = state.activeTab === 'watch-profiles';
      watchTab.classList.toggle('is-active', watchActive);
      watchTab.setAttribute('aria-selected', watchActive ? 'true' : 'false');
    }
    var recTab = document.getElementById('tab-recordings');
    if (recTab) {
      recTab.textContent = tr('downloads.tab_recordings');
      var recActive = state.activeTab === 'call-recordings';
      recTab.classList.toggle('is-active', recActive);
      recTab.setAttribute('aria-selected', recActive ? 'true' : 'false');
    }
  }

  function buildThumbNode(rec) {
    var wrap = el('div', { className: 'rk-dl-thumb' });
    var path = rec.filePath;
    if (path && isImagePath(path)) {
      var assetUrl = safeAssetUrl(path);
      if (assetUrl) {
        var img = el('img', {
          src: assetUrl,
          alt: rec.author ? '@' + rec.author : fileName(path),
          loading: 'lazy',
        });
        img.addEventListener('error', function () {
          wrap.textContent = '';
          wrap.appendChild(svgIcon('image', 22));
        });
        wrap.appendChild(img);
        return wrap;
      }
    }
    wrap.appendChild(svgIcon(isVideoPath(path) ? 'video' : (isImagePath(path) ? 'image' : 'file'), 22));
    return wrap;
  }

  function progressPercent(rec) {
    var total = Number(rec.bytesTotal) || 0;
    var done = Number(rec.bytesDone) || 0;
    var status = String(rec.status || '').toLowerCase();
    if (status === 'done') return 100;
    if (total > 0) return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    return 0;
  }

  function progressText(rec) {
    var total = Number(rec.bytesTotal) || 0;
    var done = Number(rec.bytesDone) || 0;
    if (total > 0) {
      return lb('bytesRatio', { done: formatBytes(done), total: formatBytes(total) });
    }
    if (done > 0) {
      return lb('bytesUnknown', { done: formatBytes(done) });
    }
    return '—';
  }

  function createDownloadCard(rec) {
    var isSelected = Boolean(state.selectedDownloadIds[rec.id]);
    var card = el('article', {
      className: 'rk-dl-card' + (isSelected ? ' is-selected' : ''),
      dataset: { id: rec.id },
    });

    var checkbox = el('input', {
      type: 'checkbox',
      checked: isSelected,
      'aria-label': rec.author ? '@' + rec.author : rec.id,
    });
    checkbox.addEventListener('change', function () {
      if (checkbox.checked) {
        state.selectedDownloadIds[rec.id] = true;
      } else {
        delete state.selectedDownloadIds[rec.id];
      }
      card.classList.toggle('is-selected', checkbox.checked);
      updateBulkBarState();
    });

    var thumbHost = el('div', { className: 'rk-dl-thumb-host' }, buildThumbNode(rec));

    var statusBadge = el('span', {
      className: statusClass(rec.status),
      text: statusLabel(rec.status),
    });

    var authorText = rec.author ? ('@' + String(rec.author).replace(/^@+/, '')) : '@unknown';
    var timeEl = el('span', {
      className: 'rk-dl-time',
      text: formatTimestamp(rec.finishedAt || rec.createdAt),
    });

    var pathLine = el('div', {
      className: 'rk-dl-sub rk-path-text',
      text: rec.filePath ? fileName(rec.filePath) : (rec.url || ''),
      title: rec.filePath || rec.url || '',
    });

    var bar = el('div', { className: 'rk-progress-bar' });
    bar.style.width = progressPercent(rec) + '%';
    var bytesEl = el('span', { className: 'rk-dl-bytes', text: progressText(rec) });
    var progressWrap = el('div', { className: 'rk-dl-progress-wrap' }, [
      el('div', { className: 'rk-progress' }, bar),
      bytesEl,
    ]);

    var errorEl = el('div', {
      className: 'rk-dl-error',
      text: (String(rec.status || '').toLowerCase() === 'failed' && rec.error) ? rec.error : '',
      hidden: !(String(rec.status || '').toLowerCase() === 'failed' && rec.error),
    });

    var revealBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: tr('downloads.reveal'),
      disabled: !rec.filePath,
      onClick: function () {
        var latest = state.downloads.find(function (item) { return item.id === rec.id; });
        var targetPath = latest && latest.filePath ? latest.filePath : '';
        if (!targetPath) {
          showToast(lb('revealMissing'), true);
          return;
        }
        invoke('reveal_in_folder', { path: targetPath }).catch(function (err) {
          showToast(String(err), true);
        });
      },
    });

    var copyUrlBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: tr('downloads.copy_url'),
      disabled: !safeExternalUrl(rec.url),
      onClick: function () {
        var latest = state.downloads.find(function (item) { return item.id === rec.id; });
        var safeUrl = safeExternalUrl(latest && latest.url ? latest.url : '');
        if (!safeUrl) {
          showToast(lb('invalidUrl'), true);
          return;
        }
        copyToClipboard(safeUrl);
      },
    });

    var retryBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-primary',
      text: tr('downloads.retry'),
      hidden: String(rec.status || '').toLowerCase() !== 'failed',
      onClick: function () {
        invoke('retry_download', { jobId: rec.id })
          .then(function () {
            showToast(lb('retryStarted'));
          })
          .catch(function (err) {
            showToast(String(err), true);
          });
      },
    });

    var deleteBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-danger',
      text: tr('downloads.delete'),
      onClick: function () {
        var latest = state.downloads.find(function (item) { return item.id === rec.id; }) || rec;
        openDeleteDownloadModal(latest);
      },
    });

    var body = el('div', { className: 'rk-dl-body' }, [
      el('div', { className: 'rk-dl-top' }, [
        el('div', { className: 'rk-dl-identity' }, [
          el('span', { className: 'rk-dl-author', text: authorText }),
          el('span', { className: 'rk-badge', text: typeLabel(rec.mediaType) }),
          el('span', { className: 'rk-badge', text: '#' + String(rec.accountId || 1) }),
          statusBadge,
        ]),
        timeEl,
      ]),
      pathLine,
      progressWrap,
      errorEl,
      el('div', { className: 'rk-dl-actions' }, [
        revealBtn,
        copyUrlBtn,
        retryBtn,
        deleteBtn,
      ]),
    ]);

    card.appendChild(el('div', { className: 'rk-dl-card-main' }, [
      el('div', { className: 'rk-dl-check' }, checkbox),
      thumbHost,
      body,
    ]));

    state.dlNodes[rec.id] = {
      card: card,
      checkbox: checkbox,
      thumbHost: thumbHost,
      renderedThumbPath: rec.filePath || '',
      statusBadge: statusBadge,
      timeEl: timeEl,
      pathLine: pathLine,
      bar: bar,
      bytesEl: bytesEl,
      errorEl: errorEl,
      revealBtn: revealBtn,
      copyUrlBtn: copyUrlBtn,
      retryBtn: retryBtn,
    };

    return card;
  }

  function patchDownloadCard(rec) {
    var refs = state.dlNodes[rec.id];
    if (!refs) return false;
    var s = String(rec.status || 'queued').toLowerCase();
    refs.statusBadge.className = statusClass(s);
    refs.statusBadge.textContent = statusLabel(s);
    refs.timeEl.textContent = formatTimestamp(rec.finishedAt || rec.createdAt);
    refs.pathLine.textContent = rec.filePath ? fileName(rec.filePath) : (rec.url || '');
    refs.pathLine.title = rec.filePath || rec.url || '';
    refs.bar.style.width = progressPercent(rec) + '%';
    refs.bytesEl.textContent = progressText(rec);
    var showError = s === 'failed' && Boolean(rec.error);
    refs.errorEl.textContent = showError ? rec.error : '';
    refs.errorEl.hidden = !showError;
    refs.revealBtn.disabled = !rec.filePath;
    refs.copyUrlBtn.disabled = !safeExternalUrl(rec.url);
    refs.retryBtn.hidden = s !== 'failed';

    var nextPath = rec.filePath || '';
    if (nextPath !== refs.renderedThumbPath) {
      refs.renderedThumbPath = nextPath;
      refs.thumbHost.textContent = '';
      refs.thumbHost.appendChild(buildThumbNode(rec));
    }
    return true;
  }

  function openDeleteDownloadModal(rec) {
    var check = el('input', { type: 'checkbox', checked: false });
    var extra = null;
    if (rec.filePath) {
      extra = el('label', { className: 'rk-check-row' }, [
        check,
        el('span', { text: lb('deleteFileAlso') }),
      ]);
    }
    openConfirmModal({
      title: lb('deleteTitle'),
      body: lb('deleteBody') + (rec.filePath ? ('\n' + fileName(rec.filePath)) : ''),
      extra: extra,
      destructive: true,
      confirmText: tr('downloads.delete'),
      onConfirm: function () {
        var delFile = Boolean(rec.filePath && check.checked);
        invoke('delete_download', { jobId: rec.id, deleteFile: delFile })
          .then(function () {
            delete state.selectedDownloadIds[rec.id];
            state.downloads = state.downloads.filter(function (item) { return item.id !== rec.id; });
            showToast(lb('deletedDone'));
            renderDownloadList();
          })
          .catch(function (err) {
            showToast(String(err), true);
          });
      },
    });
  }

  function openBulkDeleteModal() {
    var ids = selectedIds();
    if (!ids.length) return;
    var check = el('input', { type: 'checkbox', checked: false });
    var extra = el('label', { className: 'rk-check-row' }, [
      check,
      el('span', { text: lb('deleteFileAlso') }),
    ]);
    openConfirmModal({
      title: lb('bulkDeleteTitle', { count: ids.length }),
      body: lb('bulkDeleteBody'),
      extra: extra,
      destructive: true,
      confirmText: tr('downloads.bulk_delete'),
      onConfirm: function () {
        var delFile = Boolean(check.checked);
        Promise.allSettled(ids.map(function (id) {
          return invoke('delete_download', { jobId: id, deleteFile: delFile });
        })).then(function (results) {
          var okCount = 0;
          results.forEach(function (res, idx) {
            if (res.status === 'fulfilled') {
              okCount += 1;
              delete state.selectedDownloadIds[ids[idx]];
            }
          });
          showToast(lb('bulkDeletedDone', { count: okCount }));
          fetchDownloads();
        });
      },
    });
  }

  function openClearCompletedModal() {
    openConfirmModal({
      title: lb('clearCompletedTitle'),
      body: lb('clearCompletedBody'),
      destructive: true,
      confirmText: tr('downloads.clear_completed'),
      onConfirm: function () {
        invoke('clear_downloads', { mode: 'done' })
          .then(function () {
            showToast(lb('clearCompletedDone'));
            fetchDownloads();
          })
          .catch(function (err) {
            showToast(String(err), true);
          });
      },
    });
  }

  function retryAllFailed() {
    var failed = state.downloads.filter(function (rec) {
      return rec && String(rec.status || '').toLowerCase() === 'failed';
    });
    if (!failed.length) {
      showToast(lb('noFailedToRetry'));
      return;
    }
    Promise.allSettled(failed.map(function (rec) {
      return invoke('retry_download', { jobId: rec.id });
    })).then(function (results) {
      var okCount = results.filter(function (r) { return r.status === 'fulfilled'; }).length;
      showToast(lb('retryAllFailedDone', { count: okCount }), okCount === 0);
      fetchDownloads();
    });
  }

  function updateBulkBarState() {
    var selCount = selectedIds().length;
    var total = state.downloads.length;
    var failedCount = state.downloads.filter(function (r) {
      return r && String(r.status || '').toLowerCase() === 'failed';
    }).length;
    var doneCount = state.downloads.filter(function (r) {
      return r && String(r.status || '').toLowerCase() === 'done';
    }).length;

    var selectAllBox = document.getElementById('dl-select-all');
    if (selectAllBox) {
      selectAllBox.checked = total > 0 && selCount === total;
      selectAllBox.indeterminate = selCount > 0 && selCount < total;
      selectAllBox.disabled = total === 0;
    }

    var countEl = document.getElementById('dl-selection-count');
    if (countEl) {
      countEl.textContent = selCount > 0
        ? lb('selectedCount', { count: selCount })
        : lb('itemCount', { count: total });
    }

    var bulkDelBtn = document.getElementById('dl-bulk-delete');
    if (bulkDelBtn) bulkDelBtn.disabled = selCount === 0;

    var retryBtn = document.getElementById('dl-retry-failed');
    if (retryBtn) retryBtn.disabled = failedCount === 0;

    var clearBtn = document.getElementById('dl-clear-done');
    if (clearBtn) clearBtn.disabled = doneCount === 0;
  }

  function renderDownloadList() {
    var listHost = document.getElementById('dl-list-host');
    if (!listHost) return;
    listHost.textContent = '';
    state.dlNodes = {};

    if (!state.downloads.length) {
      var hasFilter = Boolean(
        state.dlFilter.accountId !== null ||
        state.dlFilter.mediaType ||
        state.dlFilter.status ||
        state.dlFilter.query.trim()
      );
      listHost.appendChild(el('div', { className: 'rk-group' }, [
        el('div', {
          className: 'rk-empty-state',
          text: hasFilter ? lb('emptyFilteredDownloads') : tr('downloads.empty_downloads'),
        }),
      ]));
      updateBulkBarState();
      return;
    }

    var wrap = el('div', { className: 'rk-dl-list' });
    state.downloads.forEach(function (rec) {
      wrap.appendChild(createDownloadCard(rec));
    });
    listHost.appendChild(wrap);
    updateBulkBarState();
  }

  function renderDownloadsTab(main) {
    var acctSelect = el('select', {
      className: 'rk-select rk-util-filter-select',
      'aria-label': tr('downloads.filter_account'),
    });
    acctSelect.appendChild(el('option', { value: '', text: tr('downloads.filter_account') + ': ' + tr('downloads.filter_all') }));
    for (var i = 1; i <= 9; i++) {
      acctSelect.appendChild(el('option', {
        value: String(i),
        text: tr('app.account_n', { n: i }),
        selected: state.dlFilter.accountId === i,
      }));
    }
    acctSelect.addEventListener('change', function () {
      state.dlFilter.accountId = acctSelect.value ? parseInt(acctSelect.value, 10) : null;
      fetchDownloads();
    });

    var typeSelect = el('select', {
      className: 'rk-select rk-util-filter-select',
      'aria-label': tr('downloads.filter_type'),
    });
    typeSelect.appendChild(el('option', { value: '', text: tr('downloads.filter_type') + ': ' + tr('downloads.filter_all') }));
    MEDIA_TYPES.forEach(function (mt) {
      typeSelect.appendChild(el('option', {
        value: mt,
        text: typeLabel(mt),
        selected: state.dlFilter.mediaType === mt,
      }));
    });
    typeSelect.addEventListener('change', function () {
      state.dlFilter.mediaType = typeSelect.value;
      fetchDownloads();
    });

    var statusSelect = el('select', {
      className: 'rk-select rk-util-filter-select',
      'aria-label': tr('downloads.filter_status'),
    });
    statusSelect.appendChild(el('option', { value: '', text: tr('downloads.filter_status') + ': ' + tr('downloads.filter_all') }));
    STATUS_LIST.forEach(function (st) {
      statusSelect.appendChild(el('option', {
        value: st,
        text: statusLabel(st),
        selected: state.dlFilter.status === st,
      }));
    });
    statusSelect.addEventListener('change', function () {
      state.dlFilter.status = statusSelect.value;
      fetchDownloads();
    });

    var searchInput = el('input', {
      type: 'search',
      className: 'rk-input rk-util-search',
      placeholder: lb('searchDownloads'),
      value: state.dlFilter.query,
    });
    searchInput.addEventListener('input', function () {
      state.dlFilter.query = searchInput.value;
      if (state.dlSearchTimer) window.clearTimeout(state.dlSearchTimer);
      state.dlSearchTimer = window.setTimeout(function () {
        state.dlSearchTimer = null;
        fetchDownloads();
      }, 180);
    });

    var toolbar = el('div', { className: 'rk-toolbar' }, [
      acctSelect,
      typeSelect,
      statusSelect,
      searchInput,
    ]);

    var selectAllBox = el('input', { type: 'checkbox', id: 'dl-select-all' });
    selectAllBox.addEventListener('change', function () {
      if (selectAllBox.checked) {
        state.downloads.forEach(function (rec) {
          if (rec && rec.id) state.selectedDownloadIds[rec.id] = true;
        });
      } else {
        state.selectedDownloadIds = {};
      }
      renderDownloadList();
    });

    var bulkbar = el('div', { className: 'rk-util-bulkbar' }, [
      el('div', { className: 'rk-util-bulk-left' }, [
        el('label', { className: 'rk-check-row' }, [
          selectAllBox,
          el('span', { text: lb('selectAll') }),
        ]),
        el('span', { id: 'dl-selection-count', className: 'rk-muted' }),
      ]),
      el('div', { className: 'rk-util-bulk-right' }, [
        el('button', {
          type: 'button',
          id: 'dl-retry-failed',
          className: 'rk-btn rk-btn-sm',
          text: tr('downloads.retry_failed'),
          onClick: retryAllFailed,
        }),
        el('button', {
          type: 'button',
          id: 'dl-clear-done',
          className: 'rk-btn rk-btn-sm',
          text: tr('downloads.clear_completed'),
          onClick: openClearCompletedModal,
        }),
        el('button', {
          type: 'button',
          id: 'dl-bulk-delete',
          className: 'rk-btn rk-btn-sm rk-btn-danger',
          text: tr('downloads.bulk_delete'),
          onClick: openBulkDeleteModal,
        }),
      ]),
    ]);

    var listHost = el('div', { id: 'dl-list-host' });
    main.appendChild(toolbar);
    main.appendChild(bulkbar);
    main.appendChild(listHost);
    renderDownloadList();
  }

  function buildDmMediaTile(filePath) {
    var tile = el('div', { className: 'rk-dm-media-tile' });
    var showFallback = function (iconName) {
      tile.textContent = '';
      tile.appendChild(el('div', { className: 'rk-dm-media-fallback' }, [
        svgIcon(iconName || 'image', 22),
        el('span', { text: lb('mediaUnavailable') }),
        filePath ? el('span', { className: 'rk-path-text', text: fileName(filePath) }) : null,
      ]));
    };

    var assetUrl = safeAssetUrl(filePath);
    if (!assetUrl) {
      showFallback(isVideoPath(filePath) ? 'video' : 'image');
      return tile;
    }

    if (isVideoPath(filePath)) {
      var video = el('video', {
        src: assetUrl,
        controls: true,
        preload: 'metadata',
      });
      video.addEventListener('error', function () {
        showFallback('video');
      });
      tile.appendChild(video);
      return tile;
    }

    if (isImagePath(filePath)) {
      var img = el('img', {
        src: assetUrl,
        alt: fileName(filePath),
        loading: 'lazy',
      });
      img.addEventListener('error', function () {
        showFallback('image');
      });
      tile.appendChild(img);
      return tile;
    }

    showFallback('file');
    return tile;
  }

  function populateDmMediaGrid(grid, paths) {
    grid.textContent = '';
    var list = Array.isArray(paths) ? paths : [];
    if (!list.length) {
      grid.hidden = true;
      return;
    }
    grid.hidden = false;
    list.forEach(function (p) {
      if (typeof p === 'string' && p.trim()) {
        grid.appendChild(buildDmMediaTile(p));
      }
    });
  }

  function dmKey(rec) {
    return String(rec.accountId) + ':' + String(rec.id);
  }

  function sameDm(a, b) {
    return Boolean(a && b && a.accountId === b.accountId && a.id === b.id);
  }

  function createDmCard(rec) {
    var card = el('article', {
      className: 'rk-dm-card',
      dataset: { id: rec.id, accountId: rec.accountId },
    });

    var senderEl = el('span', {
      className: 'rk-dl-author',
      text: rec.sender || '@unknown',
    });
    var acctBadge = el('span', {
      className: 'rk-badge',
      text: '#' + String(rec.accountId || 1),
    });
    var unsentBadge = el('span', {
      className: 'rk-badge',
      text: lb('unsentKeptLocally'),
    });
    var timeEl = el('span', {
      className: 'rk-dl-time',
      text: formatTimestamp(rec.unsentAt || rec.originalTs),
    });

    var threadEl = el('div', {
      className: 'rk-dm-thread',
      text: lb('threadLabel', { id: rec.threadId || '—' }),
    });

    var textEl = el('p', {
      className: 'rk-dm-text' + (rec.text ? '' : ' rk-muted'),
      text: rec.text ? rec.text : lb('emptyDmNoText'),
    });

    var mediaGrid = el('div', { className: 'rk-dm-media-grid' });
    populateDmMediaGrid(mediaGrid, rec.localMediaPaths);

    var copyBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: lb('copyText'),
      disabled: !rec.text,
      onClick: function () {
        var latest = state.retainedDms.find(function (item) { return sameDm(item, rec); });
        copyToClipboard(latest && latest.text ? latest.text : '');
      },
    });

    var firstLocal = (Array.isArray(rec.localMediaPaths) && rec.localMediaPaths[0]) ? rec.localMediaPaths[0] : '';
    var revealBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: tr('downloads.reveal'),
      disabled: !firstLocal,
      onClick: function () {
        var latest = state.retainedDms.find(function (item) { return sameDm(item, rec); });
        var path = (latest && Array.isArray(latest.localMediaPaths) && latest.localMediaPaths[0])
          ? latest.localMediaPaths[0]
          : '';
        if (!path) {
          showToast(lb('revealMissing'), true);
          return;
        }
        invoke('reveal_in_folder', { path: path }).catch(function (err) {
          showToast(String(err), true);
        });
      },
    });

    var deleteBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-danger',
      text: tr('downloads.delete'),
      onClick: function () {
        openConfirmModal({
          title: lb('deleteDmTitle'),
          body: lb('deleteDmBody'),
          destructive: true,
          confirmText: tr('downloads.delete'),
          onConfirm: function () {
            invoke('delete_retained_dm', { accountId: rec.accountId, id: rec.id })
              .then(function () {
                state.retainedDms = state.retainedDms.filter(function (item) {
                  return !(item.accountId === rec.accountId && item.id === rec.id);
                });
                showToast(lb('deletedDone'));
                renderDmList();
              })
              .catch(function (err) {
                showToast(String(err), true);
              });
          },
        });
      },
    });

    card.appendChild(el('div', { className: 'rk-dm-head' }, [
      el('div', { className: 'rk-dm-meta' }, [
        senderEl,
        acctBadge,
        unsentBadge,
      ]),
      timeEl,
    ]));
    card.appendChild(threadEl);
    card.appendChild(textEl);
    card.appendChild(mediaGrid);
    card.appendChild(el('div', { className: 'rk-dm-actions' }, [
      copyBtn,
      revealBtn,
      deleteBtn,
    ]));

    state.dmNodes[dmKey(rec)] = {
      card: card,
      senderEl: senderEl,
      acctBadge: acctBadge,
      timeEl: timeEl,
      threadEl: threadEl,
      textEl: textEl,
      mediaGrid: mediaGrid,
      copyBtn: copyBtn,
      revealBtn: revealBtn,
    };

    return card;
  }

  function patchDmCard(rec) {
    var refs = state.dmNodes[dmKey(rec)];
    if (!refs) return false;
    refs.senderEl.textContent = rec.sender || '@unknown';
    refs.acctBadge.textContent = '#' + String(rec.accountId || 1);
    refs.timeEl.textContent = formatTimestamp(rec.unsentAt || rec.originalTs);
    refs.threadEl.textContent = lb('threadLabel', { id: rec.threadId || '—' });
    refs.textEl.textContent = rec.text ? rec.text : lb('emptyDmNoText');
    refs.textEl.className = 'rk-dm-text' + (rec.text ? '' : ' rk-muted');
    populateDmMediaGrid(refs.mediaGrid, rec.localMediaPaths);
    refs.copyBtn.disabled = !rec.text;
    var firstLocal = (Array.isArray(rec.localMediaPaths) && rec.localMediaPaths[0]) ? rec.localMediaPaths[0] : '';
    refs.revealBtn.disabled = !firstLocal;
    return true;
  }

  function renderDmList() {
    var listHost = document.getElementById('dm-list-host');
    if (!listHost) return;
    listHost.textContent = '';
    state.dmNodes = {};

    var clearBtn = document.getElementById('dm-clear-account');
    if (clearBtn) {
      clearBtn.disabled = state.dmFilter.accountId === null;
      clearBtn.title = state.dmFilter.accountId === null ? lb('clearAccountHint') : '';
    }

    if (!state.retainedDms.length) {
      var hasFilter = Boolean(state.dmFilter.accountId !== null || state.dmFilter.query.trim());
      listHost.appendChild(el('div', { className: 'rk-group' }, [
        el('div', {
          className: 'rk-empty-state',
          text: hasFilter ? lb('emptyFilteredDms') : tr('downloads.empty_dms'),
        }),
      ]));
      return;
    }

    var wrap = el('div', { className: 'rk-dm-list' });
    state.retainedDms.forEach(function (rec) {
      wrap.appendChild(createDmCard(rec));
    });
    listHost.appendChild(wrap);
  }

  function renderRetainedDmsTab(main) {
    var acctSelect = el('select', {
      className: 'rk-select rk-util-filter-select',
      'aria-label': tr('downloads.filter_account'),
    });
    acctSelect.appendChild(el('option', { value: '', text: tr('downloads.filter_account') + ': ' + tr('downloads.filter_all') }));
    for (var i = 1; i <= 9; i++) {
      acctSelect.appendChild(el('option', {
        value: String(i),
        text: tr('app.account_n', { n: i }),
        selected: state.dmFilter.accountId === i,
      }));
    }
    acctSelect.addEventListener('change', function () {
      state.dmFilter.accountId = acctSelect.value ? parseInt(acctSelect.value, 10) : null;
      fetchRetainedDms();
    });

    var searchInput = el('input', {
      type: 'search',
      className: 'rk-input rk-util-search',
      placeholder: lb('searchDms'),
      value: state.dmFilter.query,
    });
    searchInput.addEventListener('input', function () {
      state.dmFilter.query = searchInput.value;
      if (state.dmSearchTimer) window.clearTimeout(state.dmSearchTimer);
      state.dmSearchTimer = window.setTimeout(function () {
        state.dmSearchTimer = null;
        fetchRetainedDms();
      }, 180);
    });

    var clearAccountBtn = el('button', {
      type: 'button',
      id: 'dm-clear-account',
      className: 'rk-btn rk-btn-danger',
      text: tr('downloads.clear_account_dms'),
      disabled: state.dmFilter.accountId === null,
      title: state.dmFilter.accountId === null ? lb('clearAccountHint') : '',
      onClick: function () {
        var acctId = state.dmFilter.accountId;
        if (acctId === null) {
          showToast(lb('clearAccountHint'), true);
          return;
        }
        openConfirmModal({
          title: lb('clearAccountTitle', { n: acctId }),
          body: lb('clearAccountBody', { n: acctId }),
          destructive: true,
          confirmText: tr('downloads.clear_account_dms'),
          onConfirm: function () {
            invoke('clear_retained_dms', { accountId: acctId })
              .then(function () {
                showToast(lb('clearAccountDone', { n: acctId }));
                fetchRetainedDms();
              })
              .catch(function (err) {
                showToast(String(err), true);
              });
          },
        });
      },
    });

    var toolbar = el('div', { className: 'rk-toolbar' }, [
      acctSelect,
      searchInput,
      clearAccountBtn,
    ]);

    var listHost = el('div', { id: 'dm-list-host' });
    main.appendChild(toolbar);
    main.appendChild(listHost);
    renderDmList();
  }

  function validWatchUsername(raw) {
    var name = String(raw || '').trim().replace(/^@+/, '');
    if (!name || name.length > 30) return null;
    return /^[A-Za-z0-9_.]+$/.test(name) ? name : null;
  }

  function formatIntervalLabel(mins) {
    var n = Number(mins) || 60;
    if (n >= 60 && n % 60 === 0) {
      return tr('watch.interval_h', { n: n / 60 });
    }
    return tr('watch.interval_m', { n: n });
  }

  function resetWatchForm() {
    state.watchForm = {
      id: null,
      username: '',
      accountId: state.openerAccountId || 1,
      intervalMins: 60,
      includePosts: true,
      includeReels: true,
      includeStories: false,
    };
  }

  function fetchWatchProfiles() {
    var seq = ++state.watchLoadSeq;
    return invoke('list_watch_profiles')
      .then(function (list) {
        if (seq !== state.watchLoadSeq) return;
        state.watchProfiles = Array.isArray(list) ? list : [];
        if (state.activeTab === 'watch-profiles') renderWatchList();
      })
      .catch(function (err) {
        if (seq !== state.watchLoadSeq) return;
        showToast(String(err || lb('loadFailed')), true);
      });
  }

  function createWatchCard(entry) {
    var card = el('article', {
      className: 'rk-watch-card',
      dataset: { id: entry.id },
    });

    var statusBadge = el('span', {
      className: entry.enabled ? 'rk-badge rk-status-done' : 'rk-badge',
      text: entry.enabled ? tr('watch.enabled_badge') : tr('watch.paused_badge'),
    });

    var typeBadges = [];
    if (entry.includePosts) typeBadges.push(el('span', { className: 'rk-badge rk-badge-accent', text: tr('watch.include_posts') }));
    if (entry.includeReels) typeBadges.push(el('span', { className: 'rk-badge rk-badge-info', text: tr('watch.include_reels') }));
    if (entry.includeStories) typeBadges.push(el('span', { className: 'rk-badge', text: tr('watch.include_stories') }));

    var seenCount = Array.isArray(entry.seenIds) ? entry.seenIds.length : 0;
    var checkedLabel = entry.lastCheckedAt
      ? formatTimestamp(Number(entry.lastCheckedAt) * 1000)
      : tr('watch.never');

    var head = el('div', { className: 'rk-watch-head' }, [
      el('div', { className: 'rk-watch-meta' }, [
        el('span', { className: 'rk-dl-author', text: '@' + String(entry.username || '').replace(/^@+/, '') }),
        el('span', { className: 'rk-badge', text: '#' + String(entry.accountId || 1) }),
        el('span', { className: 'rk-badge', text: formatIntervalLabel(entry.intervalMins) }),
        statusBadge,
      ]),
      el('span', { className: 'rk-dl-time', text: tr('watch.last_checked', { time: checkedLabel }) }),
    ]);

    var subMeta = el('div', { className: 'rk-watch-meta' }, typeBadges.concat([
      el('span', { className: 'rk-badge', text: tr('watch.seen_count', { count: seenCount }) }),
    ]));

    card.appendChild(head);
    card.appendChild(subMeta);

    if (entry.lastError && String(entry.lastError).trim()) {
      card.appendChild(el('div', {
        className: 'rk-watch-error',
        text: tr('watch.last_error', { error: String(entry.lastError) }),
      }));
    }

    var editBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: tr('watch.edit'),
      onClick: function () {
        state.watchForm = {
          id: entry.id,
          username: String(entry.username || ''),
          accountId: Number(entry.accountId) || 1,
          intervalMins: Number(entry.intervalMins) || 60,
          includePosts: Boolean(entry.includePosts),
          includeReels: Boolean(entry.includeReels),
          includeStories: Boolean(entry.includeStories),
        };
        render();
        var input = document.getElementById('watch-username-input');
        if (input) {
          input.focus();
          input.select();
        }
      },
    });

    var toggleBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: entry.enabled ? tr('watch.pause') : tr('watch.enable'),
      onClick: function () {
        var updated = {
          id: entry.id,
          accountId: Number(entry.accountId) || 1,
          username: entry.username,
          enabled: !entry.enabled,
          includePosts: Boolean(entry.includePosts),
          includeReels: Boolean(entry.includeReels),
          includeStories: Boolean(entry.includeStories),
          intervalMins: Number(entry.intervalMins) || 60,
          lastCheckedAt: entry.lastCheckedAt || null,
          lastError: entry.lastError || null,
          seenIds: Array.isArray(entry.seenIds) ? entry.seenIds : [],
        };
        invoke('upsert_watch_profile', { entry: updated })
          .then(function () {
            showToast(tr('watch.saved'));
            return fetchWatchProfiles();
          })
          .catch(function (err) {
            showToast(String(err), true);
          });
      },
    });

    var checkBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-primary',
      text: tr('watch.check_now'),
      onClick: function () {
        invoke('trigger_watch_check', { id: entry.id })
          .then(function () {
            showToast(tr('watch.check_triggered', { username: entry.username }));
          })
          .catch(function (err) {
            var msg = String(err || '');
            if (msg.toLowerCase().indexOf('not open') !== -1) {
              showToast(tr('watch.window_not_open', { n: entry.accountId, username: entry.username }), true);
            } else {
              showToast(msg, true);
            }
          });
      },
    });

    var deleteBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-danger',
      text: tr('watch.delete'),
      onClick: function () {
        openConfirmModal({
          title: tr('watch.delete_title'),
          body: tr('watch.delete_body', { username: entry.username }),
          destructive: true,
          confirmText: tr('watch.delete'),
          onConfirm: function () {
            invoke('delete_watch_profile', { id: entry.id })
              .then(function () {
                var wasEditing = state.watchForm.id === entry.id;
                if (wasEditing) resetWatchForm();
                state.watchProfiles = state.watchProfiles.filter(function (item) { return item.id !== entry.id; });
                showToast(tr('watch.deleted'));
                if (wasEditing) render();
                else renderWatchList();
              })
              .catch(function (err) {
                showToast(String(err), true);
              });
          },
        });
      },
    });

    card.appendChild(el('div', { className: 'rk-watch-actions' }, [
      checkBtn,
      toggleBtn,
      editBtn,
      deleteBtn,
    ]));

    return card;
  }

  function renderWatchList() {
    var listHost = document.getElementById('watch-list-host');
    if (!listHost) return;
    listHost.textContent = '';

    var countEl = document.getElementById('watch-count-label');
    if (countEl) {
      countEl.textContent = tr('watch.count', { count: state.watchProfiles.length });
    }

    if (!state.watchProfiles.length) {
      listHost.appendChild(el('div', { className: 'rk-group' }, [
        el('div', {
          className: 'rk-empty-state',
          text: tr('watch.empty'),
        }),
      ]));
      return;
    }

    var wrap = el('div', { className: 'rk-watch-list' });
    state.watchProfiles.forEach(function (entry) {
      wrap.appendChild(createWatchCard(entry));
    });
    listHost.appendChild(wrap);
  }

  function renderWatchTab(main) {
    var editing = Boolean(state.watchForm.id);

    var usernameInput = el('input', {
      type: 'text',
      id: 'watch-username-input',
      className: 'rk-input',
      placeholder: '@' + tr('watch.username_placeholder'),
      value: state.watchForm.username,
      onInput: function (e) {
        state.watchForm.username = e.target.value;
      },
    });

    var acctSelect = el('select', {
      className: 'rk-select',
      'aria-label': tr('watch.account'),
    });
    for (var i = 1; i <= 9; i++) {
      acctSelect.appendChild(el('option', {
        value: String(i),
        text: tr('app.account_n', { n: i }),
        selected: Number(state.watchForm.accountId) === i,
      }));
    }
    acctSelect.addEventListener('change', function () {
      state.watchForm.accountId = parseInt(acctSelect.value, 10) || 1;
    });

    var intervalSelect = el('select', {
      className: 'rk-select',
      'aria-label': tr('watch.interval'),
    });
    WATCH_INTERVALS.forEach(function (mins) {
      intervalSelect.appendChild(el('option', {
        value: String(mins),
        text: formatIntervalLabel(mins),
        selected: Number(state.watchForm.intervalMins) === mins,
      }));
    });
    intervalSelect.addEventListener('change', function () {
      state.watchForm.intervalMins = parseInt(intervalSelect.value, 10) || 60;
    });

    var postsChk = el('input', {
      type: 'checkbox',
      checked: Boolean(state.watchForm.includePosts),
      onChange: function (e) { state.watchForm.includePosts = e.target.checked; },
    });
    var reelsChk = el('input', {
      type: 'checkbox',
      checked: Boolean(state.watchForm.includeReels),
      onChange: function (e) { state.watchForm.includeReels = e.target.checked; },
    });
    var storiesChk = el('input', {
      type: 'checkbox',
      checked: Boolean(state.watchForm.includeStories),
      onChange: function (e) { state.watchForm.includeStories = e.target.checked; },
    });

    function submitWatchForm() {
      var uname = validWatchUsername(usernameInput.value);
      if (!uname) {
        showToast(tr('watch.username_invalid'), true);
        usernameInput.focus();
        return;
      }
      if (!postsChk.checked && !reelsChk.checked && !storiesChk.checked) {
        showToast(tr('watch.include_required'), true);
        return;
      }

      var existing = state.watchForm.id
        ? state.watchProfiles.find(function (item) { return item.id === state.watchForm.id; })
        : null;
      var sameTarget = existing &&
        Number(existing.accountId) === (parseInt(acctSelect.value, 10) || 1) &&
        String(existing.username || '').toLowerCase() === uname.toLowerCase();

      var entry = {
        id: state.watchForm.id || '',
        accountId: parseInt(acctSelect.value, 10) || 1,
        username: uname,
        enabled: existing ? Boolean(existing.enabled) : true,
        includePosts: Boolean(postsChk.checked),
        includeReels: Boolean(reelsChk.checked),
        includeStories: Boolean(storiesChk.checked),
        intervalMins: parseInt(intervalSelect.value, 10) || 60,
        lastCheckedAt: sameTarget ? (existing.lastCheckedAt || null) : null,
        lastError: sameTarget ? (existing.lastError || null) : null,
        seenIds: sameTarget && Array.isArray(existing.seenIds) ? existing.seenIds : [],
      };

      invoke('upsert_watch_profile', { entry: entry })
        .then(function () {
          showToast(tr('watch.saved'));
          resetWatchForm();
          return fetchWatchProfiles().then(function () {
            if (state.activeTab === 'watch-profiles') render();
          });
        })
        .catch(function (err) {
          showToast(String(err), true);
        });
    }

    var form = el('form', {
      className: 'rk-watch-form',
      onSubmit: function (e) {
        e.preventDefault();
        submitWatchForm();
      },
    }, [
      el('div', { className: 'rk-watch-head' }, [
        el('span', { className: 'rk-watch-form-title', text: editing ? tr('watch.edit_title') : tr('watch.add_title') }),
        el('span', { id: 'watch-count-label', className: 'rk-dl-time', text: tr('watch.count', { count: state.watchProfiles.length }) }),
      ]),
      el('div', { className: 'rk-watch-grid' }, [
        el('div', { className: 'rk-watch-field' }, [
          el('label', { for: 'watch-username-input', text: tr('watch.username') }),
          usernameInput,
        ]),
        el('div', { className: 'rk-watch-field' }, [
          el('label', { text: tr('watch.account') }),
          acctSelect,
        ]),
        el('div', { className: 'rk-watch-field' }, [
          el('label', { text: tr('watch.interval') }),
          intervalSelect,
        ]),
      ]),
      el('div', { className: 'rk-watch-footer' }, [
        el('div', { className: 'rk-watch-checks' }, [
          el('label', { className: 'rk-check-row' }, [postsChk, el('span', { text: tr('watch.include_posts') })]),
          el('label', { className: 'rk-check-row' }, [reelsChk, el('span', { text: tr('watch.include_reels') })]),
          el('label', { className: 'rk-check-row' }, [storiesChk, el('span', { text: tr('watch.include_stories') })]),
        ]),
        el('div', { className: 'rk-watch-form-actions' }, [
          editing
            ? el('button', {
                type: 'button',
                className: 'rk-btn rk-btn-sm',
                text: tr('watch.cancel_edit'),
                onClick: function () {
                  resetWatchForm();
                  render();
                },
              })
            : null,
          el('button', {
            type: 'submit',
            className: 'rk-btn rk-btn-primary rk-btn-sm',
            text: editing ? tr('watch.save') : tr('watch.add'),
          }),
        ]),
      ]),
    ]);

    var listHost = el('div', { id: 'watch-list-host' });
    main.appendChild(form);
    main.appendChild(listHost);
    renderWatchList();
  }

  function formatDuration(secs) {
    var raw = Number(secs);
    var total = isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var mm = m < 10 ? '0' + m : String(m);
    var ss = s < 10 ? '0' + s : String(s);
    if (h > 0) return h + ':' + mm + ':' + ss;
    return mm + ':' + ss;
  }

  function isMp4Recording(rec) {
    if (!rec) return false;
    var ext = fileExtension(rec.filePath);
    if (ext === 'mp4') return true;
    var mime = String(rec.mimeType || '').toLowerCase();
    return mime.indexOf('/mp4') !== -1;
  }

  function defaultFfmpegInstallHint() {
    var os = state.platform && state.platform.os ? String(state.platform.os).toLowerCase() : '';
    if (os === 'macos' || os === 'darwin') return 'brew install ffmpeg';
    if (os === 'linux') return 'sudo apt install ffmpeg';
    return 'winget install Gyan.FFmpeg';
  }

  function matchesRecordingFilter(rec) {
    if (!rec) return false;
    if (state.recFilter.accountId !== null && Number(rec.accountId) !== state.recFilter.accountId) {
      return false;
    }
    var q = state.recFilter.query.trim().toLowerCase();
    if (q) {
      var hay = [rec.peer, rec.kind, rec.mimeType, rec.id].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function fetchCallRecordings() {
    var seq = ++state.recLoadSeq;
    var args = {};
    if (state.recFilter.accountId !== null) args.accountId = state.recFilter.accountId;
    var q = state.recFilter.query.trim();
    if (q) args.query = q;
    return invoke('list_call_recordings', args)
      .then(function (list) {
        if (seq !== state.recLoadSeq) return;
        state.callRecordings = Array.isArray(list) ? list : [];
        if (state.activeTab === 'call-recordings') renderRecordingsList();
      })
      .catch(function (err) {
        if (seq !== state.recLoadSeq) return;
        showToast(String(err || lb('loadFailed')), true);
      });
  }

  function createRecordingFallback(rec) {
    var name = fileName(rec.filePath);
    var msg = tr('recordings.media_unavailable');
    return el('div', {
      className: 'rk-rec-fallback',
      text: name ? msg + ' (' + name + ')' : msg,
    });
  }

  function handleRemuxRecording(rec) {
    if (!rec || !rec.id || state.remuxingIds[rec.id]) return;
    state.remuxingIds[rec.id] = true;
    renderRecordingsList();

    invoke('remux_call_recording_mp4', { id: rec.id })
      .then(function (updated) {
        delete state.remuxingIds[rec.id];
        if (updated && updated.id) {
          var idx = state.callRecordings.findIndex(function (item) { return item.id === updated.id; });
          if (idx >= 0) state.callRecordings[idx] = updated;
        }
        showToast(tr('recordings.converted'));
        if (state.activeTab === 'call-recordings') renderRecordingsList();
      })
      .catch(function (err) {
        delete state.remuxingIds[rec.id];
        if (state.activeTab === 'call-recordings') renderRecordingsList();
        var msg = String(err || '');
        if (msg.indexOf('ffmpeg_missing') !== -1) {
          invoke('check_ffmpeg')
            .then(function (status) {
              var hint = (status && status.installHint) ? status.installHint : defaultFfmpegInstallHint();
              showToast(tr('recordings.ffmpeg_missing', { hint: hint }), true);
            })
            .catch(function () {
              showToast(tr('recordings.ffmpeg_missing', { hint: defaultFfmpegInstallHint() }), true);
            });
        } else {
          showToast(msg, true);
        }
      });
  }

  function createRecordingCard(rec) {
    var card = el('article', {
      className: 'rk-rec-card',
      dataset: { id: rec.id },
    });

    var isVideo = String(rec.kind || '').toLowerCase() === 'video';
    var alreadyMp4 = isMp4Recording(rec);
    var extLabel = (fileExtension(rec.filePath) || (alreadyMp4 ? 'mp4' : 'webm')).toUpperCase();
    var ts = Number(rec.endedAt || rec.startedAt || 0) * 1000;

    var head = el('div', { className: 'rk-rec-head' }, [
      el('div', { className: 'rk-rec-meta' }, [
        el('span', { className: 'rk-dl-author', text: rec.peer || 'Instagram Call' }),
        el('span', { className: 'rk-badge', text: '#' + String(rec.accountId || 1) }),
        el('span', {
          className: isVideo ? 'rk-badge rk-badge-info' : 'rk-badge rk-badge-accent',
          text: isVideo ? tr('recordings.kind_video') : tr('recordings.kind_audio'),
        }),
        el('span', { className: 'rk-badge', text: extLabel }),
        el('span', { className: 'rk-badge', text: formatDuration(rec.durationSecs) }),
        el('span', { className: 'rk-dl-time', text: formatBytes(rec.bytes) }),
      ]),
      el('span', { className: 'rk-dl-time', text: formatTimestamp(ts) }),
    ]);

    var playerWrap = el('div', { className: 'rk-rec-player' });
    var assetUrl = safeAssetUrl(rec.filePath);
    if (assetUrl) {
      var mediaEl = el(isVideo ? 'video' : 'audio', {
        src: assetUrl,
        controls: true,
        preload: 'metadata',
      });
      mediaEl.addEventListener('error', function () {
        playerWrap.textContent = '';
        playerWrap.appendChild(createRecordingFallback(rec));
      });
      playerWrap.appendChild(mediaEl);
    } else {
      playerWrap.appendChild(createRecordingFallback(rec));
    }

    var revealBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm',
      text: tr('recordings.reveal'),
      disabled: !rec.filePath,
      onClick: function () {
        if (!rec.filePath) {
          showToast(lb('revealMissing'), true);
          return;
        }
        invoke('reveal_in_folder', { path: rec.filePath })
          .catch(function (err) {
            showToast(String(err), true);
          });
      },
    });

    var busy = Boolean(state.remuxingIds[rec.id]);
    var convertBtn = alreadyMp4
      ? el('span', { className: 'rk-badge rk-status-done', text: tr('recordings.already_mp4') })
      : el('button', {
          type: 'button',
          className: 'rk-btn rk-btn-sm rk-btn-primary',
          text: busy ? tr('recordings.converting') : tr('recordings.convert_mp4'),
          disabled: busy,
          onClick: function () {
            handleRemuxRecording(rec);
          },
        });

    var deleteBtn = el('button', {
      type: 'button',
      className: 'rk-btn rk-btn-sm rk-btn-danger',
      text: tr('recordings.delete'),
      onClick: function () {
        openConfirmModal({
          title: tr('recordings.delete_title'),
          body: tr('recordings.delete_body', { peer: rec.peer || 'Instagram Call' }),
          destructive: true,
          confirmText: tr('recordings.delete'),
          onConfirm: function () {
            invoke('delete_call_recording', { id: rec.id })
              .then(function () {
                state.callRecordings = state.callRecordings.filter(function (item) { return item.id !== rec.id; });
                showToast(tr('recordings.deleted'));
                if (state.activeTab === 'call-recordings') renderRecordingsList();
              })
              .catch(function (err) {
                showToast(String(err), true);
              });
          },
        });
      },
    });

    card.appendChild(head);
    card.appendChild(playerWrap);
    card.appendChild(el('div', { className: 'rk-rec-actions' }, [
      revealBtn,
      convertBtn,
      deleteBtn,
    ]));

    return card;
  }

  function renderRecordingsList() {
    var listHost = document.getElementById('rec-list-host');
    if (!listHost) return;
    listHost.textContent = '';

    var countEl = document.getElementById('rec-count-label');
    if (countEl) {
      countEl.textContent = tr('recordings.count', { count: state.callRecordings.length });
    }

    if (!state.callRecordings.length) {
      var hasFilter = state.recFilter.accountId !== null || state.recFilter.query.trim() !== '';
      listHost.appendChild(el('div', { className: 'rk-group' }, [
        el('div', {
          className: 'rk-empty-state',
          text: hasFilter ? tr('recordings.empty_filtered') : tr('recordings.empty'),
        }),
      ]));
      return;
    }

    var wrap = el('div', { className: 'rk-rec-list' });
    state.callRecordings.forEach(function (rec) {
      wrap.appendChild(createRecordingCard(rec));
    });
    listHost.appendChild(wrap);
  }

  function renderRecordingsTab(main) {
    var consentNote = el('div', {
      className: 'rk-rec-consent-note',
      text: tr('recordings.consent_notice'),
    });

    var acctSelect = el('select', {
      className: 'rk-select rk-util-filter-select',
      'aria-label': tr('downloads.filter_account'),
    });
    acctSelect.appendChild(el('option', {
      value: '',
      text: tr('downloads.filter_all') + ' · ' + tr('downloads.filter_account'),
      selected: state.recFilter.accountId === null,
    }));
    for (var i = 1; i <= 9; i++) {
      acctSelect.appendChild(el('option', {
        value: String(i),
        text: tr('app.account_n', { n: i }),
        selected: state.recFilter.accountId === i,
      }));
    }
    acctSelect.addEventListener('change', function () {
      state.recFilter.accountId = acctSelect.value ? parseInt(acctSelect.value, 10) : null;
      fetchCallRecordings();
    });

    var searchInput = el('input', {
      type: 'search',
      className: 'rk-input rk-util-search',
      placeholder: tr('recordings.search'),
      value: state.recFilter.query,
    });
    searchInput.addEventListener('input', function () {
      state.recFilter.query = searchInput.value;
      if (state.recSearchTimer) window.clearTimeout(state.recSearchTimer);
      state.recSearchTimer = window.setTimeout(function () {
        state.recSearchTimer = null;
        fetchCallRecordings();
      }, 180);
    });

    var countLabel = el('span', {
      id: 'rec-count-label',
      className: 'rk-dl-time',
      text: tr('recordings.count', { count: state.callRecordings.length }),
    });

    var toolbar = el('div', { className: 'rk-toolbar' }, [
      acctSelect,
      searchInput,
      countLabel,
    ]);

    var listHost = el('div', { id: 'rec-list-host' });
    main.appendChild(consentNote);
    main.appendChild(toolbar);
    main.appendChild(listHost);
    renderRecordingsList();
  }

  function render() {
    updateHeader();
    var main = document.getElementById('utility-main');
    if (!main) return;
    main.textContent = '';
    if (state.activeTab === 'retained-dms') {
      renderRetainedDmsTab(main);
    } else if (state.activeTab === 'watch-profiles') {
      renderWatchTab(main);
    } else if (state.activeTab === 'call-recordings') {
      renderRecordingsTab(main);
    } else {
      renderDownloadsTab(main);
    }
  }

  function switchTab(nextTab) {
    var normalized = normalizeSection(nextTab);
    if (state.activeTab === normalized) return;
    state.activeTab = normalized;
    render();
    if (normalized === 'retained-dms') {
      fetchRetainedDms();
    } else if (normalized === 'watch-profiles') {
      fetchWatchProfiles();
    } else if (normalized === 'call-recordings') {
      fetchCallRecordings();
    } else {
      fetchDownloads();
    }
  }

  function handleDownloadProgress(payload) {
    if (!payload || !payload.id) return;
    var idx = state.downloads.findIndex(function (item) { return item.id === payload.id; });
    if (idx >= 0) {
      state.downloads[idx] = payload;
      if (state.activeTab === 'downloads') {
        if (!patchDownloadCard(payload)) {
          renderDownloadList();
        } else {
          updateBulkBarState();
        }
      }
      return;
    }
    if (matchesDownloadFilter(payload)) {
      state.downloads.unshift(payload);
      if (state.activeTab === 'downloads') {
        renderDownloadList();
      }
    }
  }

  function handleRetainedDmAdded(payload) {
    if (!payload || !payload.id) return;
    var existingIdx = state.retainedDms.findIndex(function (item) { return sameDm(item, payload); });
    if (existingIdx >= 0) {
      state.retainedDms[existingIdx] = payload;
      if (state.activeTab === 'retained-dms') {
        if (!patchDmCard(payload)) renderDmList();
      }
      return;
    }
    if (matchesDmFilter(payload)) {
      state.retainedDms.unshift(payload);
      if (state.activeTab === 'retained-dms') {
        renderDmList();
      }
    }
  }

  function handleRetainedDmUpdated(payload) {
    if (!payload || !payload.id) return;
    var existingIdx = state.retainedDms.findIndex(function (item) { return sameDm(item, payload); });
    if (existingIdx < 0) return; // Ignore unknown IDs cleanly
    state.retainedDms[existingIdx] = payload;
    if (state.activeTab === 'retained-dms') {
      patchDmCard(payload);
    }
  }

  function refreshEffectiveSettings() {
    return invoke('get_settings', { accountId: state.openerAccountId })
      .then(function (eff) {
        if (!eff) return;
        if (eff.language === 'vi' || eff.language === 'en') {
          state.language = eff.language;
        }
        if (eff.profile && eff.profile.appearance) {
          applyTheme(eff.profile.appearance);
        }
      })
      .catch(function () {});
  }

  function bindEvents() {
    var dlTab = document.getElementById('tab-downloads');
    var dmTab = document.getElementById('tab-retained');
    var watchTab = document.getElementById('tab-watch');
    var recTab = document.getElementById('tab-recordings');
    if (dlTab) dlTab.addEventListener('click', function () { switchTab('downloads'); });
    if (dmTab) dmTab.addEventListener('click', function () { switchTab('retained-dms'); });
    if (watchTab) watchTab.addEventListener('click', function () { switchTab('watch-profiles'); });
    if (recTab) recTab.addEventListener('click', function () { switchTab('call-recordings'); });

    var backdrop = document.getElementById('modal-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
        closeModal();
      }
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq && typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', function () {
          if (state.appearance && state.appearance.theme === 'system') {
            applyTheme(state.appearance);
          }
        });
      }
    }

    var listen = getTauriListen();
    if (!listen) return;

    listen('rocket://download-progress', function (event) {
      handleDownloadProgress(event && event.payload ? event.payload : null);
    }).catch(function () {});

    listen('rocket://retained-dm-added', function (event) {
      handleRetainedDmAdded(event && event.payload ? event.payload : null);
    }).catch(function () {});

    listen('rocket://retained-dm-updated', function (event) {
      handleRetainedDmUpdated(event && event.payload ? event.payload : null);
    }).catch(function () {});

    listen('rocket://watch-updated', function (event) {
      var list = event && Array.isArray(event.payload) ? event.payload : null;
      if (list) {
        state.watchProfiles = list;
        if (state.activeTab === 'watch-profiles') renderWatchList();
      } else {
        fetchWatchProfiles();
      }
    }).catch(function () {});

    listen('rocket://call-recording-added', function (event) {
      var payload = event && event.payload ? event.payload : null;
      if (!payload || !payload.id) return;
      var idx = state.callRecordings.findIndex(function (item) { return item.id === payload.id; });
      if (idx >= 0) {
        state.callRecordings[idx] = payload;
      } else if (matchesRecordingFilter(payload)) {
        state.callRecordings.unshift(payload);
      }
      if (state.activeTab === 'call-recordings') renderRecordingsList();
    }).catch(function () {});

    listen('rocket://call-recording-updated', function (event) {
      var list = event && Array.isArray(event.payload) ? event.payload : null;
      if (list) {
        state.callRecordings = list.filter(matchesRecordingFilter);
        if (state.activeTab === 'call-recordings') renderRecordingsList();
      } else {
        fetchCallRecordings();
      }
    }).catch(function () {});

    listen('rocket://navigate-utility', function (event) {
      var payload = event && event.payload ? event.payload : {};
      if (payload.accountId) {
        state.openerAccountId = Math.max(1, Math.min(9, parseInt(payload.accountId, 10) || 1));
      }
      if (payload.section) {
        state.activeTab = normalizeSection(payload.section);
      }
      refreshEffectiveSettings().finally(function () {
        render();
        if (state.activeTab === 'retained-dms') {
          fetchRetainedDms();
        } else if (state.activeTab === 'watch-profiles') {
          fetchWatchProfiles();
        } else if (state.activeTab === 'call-recordings') {
          fetchCallRecordings();
        } else {
          fetchDownloads();
        }
      });
    }).catch(function () {});

    listen('rocket://settings-updated', function () {
      refreshEffectiveSettings().finally(function () {
        render();
      });
    }).catch(function () {});
  }

  function bootstrap() {
    var ctx = readQueryContext();
    state.openerAccountId = ctx.accountId;
    state.activeTab = ctx.section;
    state.watchForm.accountId = ctx.accountId;

    bindEvents();

    Promise.all([
      refreshEffectiveSettings(),
      invoke('get_platform_info').catch(function () { return state.platform; }),
    ])
      .then(function (results) {
        if (results[1]) state.platform = results[1];
        state.initialized = true;
        render();
        return Promise.all([
          fetchDownloads(),
          fetchRetainedDms(),
          fetchWatchProfiles(),
          fetchCallRecordings(),
        ]);
      })
      .catch(function (err) {
        var main = document.getElementById('utility-main');
        if (main) {
          main.textContent = '';
          main.appendChild(el('div', { className: 'rk-group' }, [
            el('div', { className: 'rk-empty-state', text: lb('loadFailed') + ' (' + String(err) + ')' }),
          ]));
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
