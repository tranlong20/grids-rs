(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;

  const seen = new Map();
  let overlay = null;
  let grid = null;
  let timer = null;
  let size = 260;
  let viewer = null;
  let current = 0;
  let dark = true;
  try { dark = localStorage.getItem('gridview-theme') !== 'light'; } catch {}
  const items = [];

  const CSS = `
  .gv{position:fixed;inset:0;z-index:2147483646;overflow:auto;background:#0f1012;color:#f2f2f3;font:13px -apple-system,BlinkMacSystemFont,Inter,sans-serif}
  .gv.gv-light{background:#fafafa;color:#1c1c1e}
  .gv-bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:6px;height:52px;padding:0 16px;background:rgba(22,23,26,.86);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-bottom:1px solid rgba(128,128,128,.22)}
  .gv-light .gv-bar{background:rgba(255,255,255,.86)}
  .gv-title{font-size:15px;font-weight:600;margin-right:auto}
  .gv-title small{font-weight:400;opacity:.55;margin-left:10px}
  .gv button{font:inherit;color:inherit;border:0;border-radius:8px;min-width:32px;height:32px;padding:0 10px;background:rgba(128,128,128,.16);cursor:pointer}
  .gv button:hover{background:rgba(128,128,128,.32)}
  .gv-grid{display:grid;gap:10px;padding:14px}
  .gv-tile{position:relative;aspect-ratio:1;overflow:hidden;border-radius:12px;background:#222;cursor:zoom-in}
  .gv-tile img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}
  .gv-tile:hover img{transform:scale(1.045)}
  .gv .gv-tile button{position:absolute;right:10px;bottom:10px;color:#fff;background:rgba(0,0,0,.62);opacity:0;transition:opacity .15s}
  .gv .gv-tile:hover button,.gv .gv-tile button:focus-visible{opacity:1}
  .gv .gv-more{display:block;margin:8px auto 28px;padding:0 24px}
  .gv-viewer{position:fixed;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(8,8,10,.94);color:#fff}
  .gv-viewer img{max-width:calc(100% - 140px);max-height:calc(100% - 110px);border-radius:10px}
  .gv-actions{display:flex;gap:8px}`;

  const addStyles = () => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  };
  let styled = false;

  const el = (tag, css, text) => {
    const node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text) node.textContent = text;
    return node;
  };

  const toast = (message) => {
    const box = el('div', 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#222;color:#fff;padding:10px 16px;border-radius:8px;font:14px -apple-system', message);
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3000);
  };

  // Videos streamed through blob: URLs cannot be saved this way.
  const sourceOf = (media) => {
    const url = media.currentSrc || media.src || '';
    return url.startsWith('https://') ? url : null;
  };

  const download = (url) => {
    if (!url) return toast('Không tải được file này');
    location.href = 'gridview-dl://save?url=' + encodeURIComponent(url);
  };

  const visibleArea = (node) => {
    const r = node.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    return w * h;
  };

  const button = (label, title, onclick) => {
    const node = el('button', '', label);
    node.title = title;
    node.onclick = (e) => { e.stopPropagation(); onclick(); };
    return node;
  };

  const save = () => {
    if (viewer) return download(items[current].url);
    const best = [...document.querySelectorAll('img,video')]
      .filter((m) => !overlay?.contains(m) && visibleArea(m) > 40000)
      .sort((a, b) => visibleArea(b) - visibleArea(a))[0];
    if (overlay) return toast('Mở một ảnh, hoặc bấm ↓ trên ảnh cần tải');
    if (!best) return toast('Không thấy ảnh hay video nào');
    download(sourceOf(best));
  };

  const hide = () => {
    viewer?.remove();
    viewer = null;
  };

  const show = (index) => {
    hide();
    current = (index + items.length) % items.length;
    const item = items[current];
    viewer = el('div');
    viewer.className = 'gv-viewer';
    const img = el('img');
    img.src = item.url;
    const actions = el('div');
    actions.className = 'gv-actions';
    actions.append(
      button('‹', 'Ảnh trước', () => show(current - 1)),
      button('↓ Tải về', 'Lưu vào Downloads', () => download(item.url)),
    );
    if (item.link) actions.append(button('Mở bài viết', 'Mở trên Instagram', () => location.assign(item.link)));
    actions.append(
      button('›', 'Ảnh sau', () => show(current + 1)),
      button('Đóng', 'Esc', hide),
    );
    viewer.append(img, actions);
    overlay.appendChild(viewer);
  };

  addEventListener('keydown', (e) => {
    if (!viewer) return;
    const action = { Escape: hide, ArrowLeft: () => show(current - 1), ArrowRight: () => show(current + 1) }[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  }, true);

  const addTile = (url, link) => {
    const index = items.push({ url, link }) - 1;
    const tile = el('div');
    tile.className = 'gv-tile';
    const img = el('img');
    img.src = url;
    tile.onclick = () => show(index);
    tile.append(img, button('↓', 'Tải về', () => download(url)));
    grid.appendChild(tile);
    overlay.querySelector('small').textContent = `${items.length} ảnh`;
  };

  // Instagram recycles off-screen posts, so keep what has been seen.
  const collect = () => {
    for (const img of document.querySelectorAll('article img, main a[href*="/p/"] img, main a[href*="/reel/"] img')) {
      if (img.naturalWidth < 300) continue;
      const url = sourceOf(img);
      if (!url) continue;
      const key = url.split('?')[0];
      if (seen.has(key)) continue;
      const anchor = img.closest('a[href*="/p/"], a[href*="/reel/"]')
        || img.closest('article')?.querySelector('a[href*="/p/"], a[href*="/reel/"]');
      seen.set(key, true);
      addTile(url, anchor?.href);
    }
  };

  const loadMore = () => window.scrollBy(0, innerHeight * 1.5);

  const layout = () => {
    if (grid) grid.style.gridTemplateColumns = `repeat(auto-fill,minmax(${size}px,1fr))`;
  };

  const resize = (delta) => {
    size = Math.min(520, Math.max(140, size + delta));
    layout();
  };

  const close = () => {
    clearInterval(timer);
    overlay?.remove();
    overlay = grid = viewer = null;
    seen.clear();
    items.length = 0;
  };

  const toggleTheme = () => {
    dark = !dark;
    overlay.classList.toggle('gv-light', !dark);
    try { localStorage.setItem('gridview-theme', dark ? 'dark' : 'light'); } catch {}
  };

  const open = () => {
    if (!styled) { addStyles(); styled = true; }
    overlay = el('div');
    overlay.className = dark ? 'gv' : 'gv gv-light';
    const bar = el('div');
    bar.className = 'gv-bar';
    const title = el('div', '', 'GridView');
    title.className = 'gv-title';
    title.appendChild(el('small'));
    bar.append(
      title,
      button('−', 'Ô nhỏ hơn', () => resize(-40)),
      button('+', 'Ô lớn hơn', () => resize(40)),
      button('◐', 'Sáng / tối', toggleTheme),
      button('✕', 'Đóng lưới', close),
    );
    grid = el('div');
    grid.className = 'gv-grid';
    const more = button('Tải thêm', 'Lấy thêm ảnh', loadMore);
    more.className = 'gv-more';
    overlay.append(bar, grid, more);
    overlay.onscroll = () => {
      if (overlay.scrollTop + overlay.clientHeight > overlay.scrollHeight - 400) loadMore();
    };
    document.body.appendChild(overlay);
    layout();
    collect();
    timer = setInterval(collect, 800);
  };

  window.__gridview = {
    toast,
    save,
    toggle: () => (overlay ? close() : open()),
    resize,
  };
})();
