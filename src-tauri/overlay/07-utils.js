  const TRACKING_PARAMS = new Set([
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
  ]);

  const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL_EN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const MONTHS_SHORT_VI = [
    'Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6',
    'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12',
  ];
  const MONTHS_FULL_VI = [
    'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
  ];

  const RE_DATE_TOKEN = /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|HH|H|hh|h|mm|m|ss|s|A|a/g;

  const stripTracking = (rawUrl) => {
    if (typeof rawUrl !== 'string' || !rawUrl) return rawUrl;
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return rawUrl;
    }
    const keysToDelete = [];
    for (const key of parsed.searchParams.keys()) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        keysToDelete.push(key);
      }
    }
    if (!keysToDelete.length) return rawUrl;
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  };

  const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

  const formatDate = (input, fmt = 'relative', lang = 'en', nowMs) => {
    if (input == null || input === '' || typeof input === 'boolean') return '';
    const d = input instanceof Date ? input : new Date(input);
    const ts = d.getTime();
    if (!Number.isFinite(ts)) return '';

    const pattern = typeof fmt === 'string' && fmt.trim() ? fmt.trim() : 'relative';
    const isVi = lang === 'vi';

    if (pattern === 'relative') {
      const refNow = Number.isFinite(nowMs) ? nowMs : Date.now();
      const diffSec = Math.max(0, Math.floor((refNow - ts) / 1000));
      if (diffSec < 60) return isVi ? 'vừa xong' : 'just now';
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return isVi ? `${diffMin} phút trước` : `${diffMin}m ago`;
      const diffHour = Math.floor(diffMin / 60);
      if (diffHour < 24) return isVi ? `${diffHour} giờ trước` : `${diffHour}h ago`;
      const diffDay = Math.floor(diffHour / 24);
      if (diffDay < 7) return isVi ? `${diffDay} ngày trước` : `${diffDay}d ago`;
      const diffWeek = Math.floor(diffDay / 7);
      if (diffWeek < 5) return isVi ? `${diffWeek} tuần trước` : `${diffWeek}w ago`;
      const diffMonth = Math.floor(diffDay / 30);
      if (diffMonth < 12) return isVi ? `${diffMonth} tháng trước` : `${diffMonth}mo ago`;
      const diffYear = Math.floor(diffDay / 365);
      return isVi ? `${diffYear} năm trước` : `${diffYear}y ago`;
    }

    const yyyy = d.getFullYear();
    const month = d.getMonth();
    const day = d.getDate();
    const h24 = d.getHours();
    const h12 = h24 % 12 || 12;
    const min = d.getMinutes();
    const sec = d.getSeconds();
    const isPm = h24 >= 12;

    const shortMonths = isVi ? MONTHS_SHORT_VI : MONTHS_SHORT_EN;
    const fullMonths = isVi ? MONTHS_FULL_VI : MONTHS_FULL_EN;

    return pattern.replace(RE_DATE_TOKEN, (token, literal) => {
      if (literal !== undefined) return literal;
      switch (token) {
        case 'YYYY': return String(yyyy);
        case 'YY': return String(yyyy).slice(-2);
        case 'MMMM': return fullMonths[month];
        case 'MMM': return shortMonths[month];
        case 'MM': return pad2(month + 1);
        case 'M': return String(month + 1);
        case 'DD': return pad2(day);
        case 'D': return String(day);
        case 'HH': return pad2(h24);
        case 'H': return String(h24);
        case 'hh': return pad2(h12);
        case 'h': return String(h12);
        case 'mm': return pad2(min);
        case 'm': return String(min);
        case 'ss': return pad2(sec);
        case 's': return String(sec);
        case 'A': return isPm ? 'PM' : 'AM';
        case 'a': return isPm ? 'pm' : 'am';
        default: return token;
      }
    });
  };

  const copyText = (text) => {
    const value = text == null ? '' : String(text);
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(value).then(() => true, () => fallbackCopy(value));
    }
    return Promise.resolve(fallbackCopy(value));
  };

  const fallbackCopy = (value) => {
    if (typeof document === 'undefined' || !document.body) return false;
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
      ta.remove();
      return !!ok;
    } catch {
      return false;
    }
  };

  const appendChildNormalized = (parent, child) => {
    if (child == null || child === false) return;
    if (Array.isArray(child)) {
      for (let i = 0; i < child.length; i += 1) {
        appendChildNormalized(parent, child[i]);
      }
      return;
    }
    if (typeof child === 'object' && child.nodeType) {
      parent.appendChild(child);
      return;
    }
    parent.appendChild(document.createTextNode(String(child)));
  };

  const el = (tag, attrs, ...children) => {
    const node = document.createElement(tag);
    if (typeof attrs === 'string') {
      if (attrs) node.className = attrs;
    } else if (attrs && typeof attrs === 'object') {
      for (const [key, val] of Object.entries(attrs)) {
        if (val == null || val === false) continue;
        if (key === 'className' || key === 'class') {
          node.className = String(val);
        } else if (key === 'text' || key === 'textContent') {
          node.textContent = String(val);
        } else if (key === 'style') {
          if (typeof val === 'string') node.style.cssText = val;
          else if (typeof val === 'object') Object.assign(node.style, val);
        } else if (key === 'dataset' && typeof val === 'object') {
          for (const [dk, dv] of Object.entries(val)) {
            if (dv != null) node.dataset[dk] = String(dv);
          }
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (val === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    for (let i = 0; i < children.length; i += 1) {
      appendChildNormalized(node, children[i]);
    }
    return node;
  };

  const ensureToastHost = () => {
    let host = document.getElementById('rk-toast-host');
    if (host) return host;
    const parent = document.body || document.documentElement;
    if (!parent) return null;
    host = el('div', { id: 'rk-toast-host', 'data-rk-ui': 'toast-host', role: 'status', 'aria-live': 'polite' });
    if (typeof RocketCore.registerOwnedRoot === 'function') {
      RocketCore.registerOwnedRoot(host);
    }
    parent.appendChild(host);
    return host;
  };

  const toast = (msg, kind = 'info', opts) => {
    if (typeof document === 'undefined') return null;
    const host = ensureToastHost();
    if (!host) return null;
    const cls = opts && opts.allowInDiscreet ? 'rk-toast rk-toast-allow-discreet' : 'rk-toast';
    const node = el('div', { className: cls, 'data-rk-ui': 'toast', 'data-kind': kind }, String(msg ?? ''));
    host.appendChild(node);
    const delay = opts && Number(opts.duration) > 0 ? Number(opts.duration) : 2600;
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateY(6px)';
      setTimeout(() => node.remove(), 220);
    }, delay);
    return node;
  };

  const sanitizeTabBar = (cfg) => {
    const tabBar = RocketCore.TabBar || globalThis.RocketTabBar;
    if (tabBar && typeof tabBar.sanitizeTabBar === 'function') {
      return tabBar.sanitizeTabBar(cfg);
    }
    const editable = ['home', 'explore', 'reels', 'messages', 'notifications', 'saved', 'places', 'profile'];
    const src = cfg && typeof cfg === 'object' ? cfg : {};
    const seen = Object.create(null);
    const visible = [];
    const hidden = [];
    const srcVis = Array.isArray(src.visible) ? src.visible : [];
    const srcHid = Array.isArray(src.hidden) ? src.hidden : [];
    for (const id of srcVis) {
      if (editable.includes(id) && !seen[id]) { seen[id] = true; visible.push(id); }
    }
    for (const id of srcHid) {
      if (editable.includes(id) && !seen[id]) { seen[id] = true; hidden.push(id); }
    }
    for (const id of editable) {
      if (!seen[id]) { seen[id] = true; hidden.push(id); }
    }
    return { visible, hidden };
  };

  const formatShortcut = (pattern, platform) => {
    const info = platform || RocketCore.platformInfo || { modKey: 'Ctrl+', altKey: 'Alt+' };
    const i18n = RocketCore.I18n || globalThis.RocketI18n;
    if (i18n && typeof i18n.formatShortcut === 'function') {
      return i18n.formatShortcut(pattern, info);
    }
    return String(pattern)
      .replace(/\{mod\}/g, info.modKey || 'Ctrl+')
      .replace(/\{alt\}/g, info.altKey || 'Alt+');
  };

  RocketCore.stripTracking = stripTracking;
  RocketCore.formatDate = formatDate;
  RocketCore.copyText = copyText;
  RocketCore.el = el;
  RocketCore.toast = toast;
  RocketCore.sanitizeTabBar = sanitizeTabBar;
  RocketCore.formatShortcut = formatShortcut;
