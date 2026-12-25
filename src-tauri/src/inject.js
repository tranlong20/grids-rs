(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;

  const seen = new Map();
  let overlay = null;
  let grid = null;
  let timer = null;
  let size = 260;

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

  const save = () => {
    const best = [...document.querySelectorAll('img,video')]
      .filter((m) => !overlay?.contains(m) && visibleArea(m) > 40000)
      .sort((a, b) => visibleArea(b) - visibleArea(a))[0];
    if (!best) return toast('Không thấy ảnh hay video nào');
    download(sourceOf(best));
  };

  const addTile = (url, link) => {
    const tile = el('div', 'position:relative;aspect-ratio:1;overflow:hidden;cursor:pointer;background:#222');
    const img = el('img', 'width:100%;height:100%;object-fit:cover');
    img.src = url;
    const button = el('button', 'position:absolute;right:6px;bottom:6px;border:0;border-radius:6px;padding:4px 8px;background:rgba(0,0,0,.7);color:#fff;cursor:pointer', '↓');
    button.onclick = (e) => { e.stopPropagation(); download(url); };
    tile.onclick = () => { if (link) location.assign(link); };
    tile.append(img, button);
    grid.appendChild(tile);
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

  const close = () => {
    clearInterval(timer);
    overlay?.remove();
    overlay = grid = null;
    seen.clear();
  };

  const open = () => {
    overlay = el('div', 'position:fixed;inset:0;z-index:2147483646;overflow:auto;background:#111;padding:8px');
    grid = el('div', 'display:grid;gap:8px');
    const more = el('button', 'display:block;margin:16px auto;padding:10px 24px;border:0;border-radius:8px;cursor:pointer', 'Tải thêm');
    more.onclick = loadMore;
    overlay.append(grid, more);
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
    resize: (delta) => {
      size = Math.min(520, Math.max(140, size + delta));
      layout();
    },
  };
})();
