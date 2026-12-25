(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;

  const seen = new Map();
  let overlay = null;
  let grid = null;
  let timer = null;
  let size = 260;
  let viewer = null;
  let tray = null;
  const stories = new Map();
  let current = 0;
  let dark = true;
  try { dark = localStorage.getItem('gridview-theme') !== 'light'; } catch {}
  const items = [];
  const LAYOUTS = [['square', 'Vuông'], ['brief', 'Gọn'], ['vertical', 'Dọc'], ['horizontal', 'Ngang']];
  let mode = 'square';
  try { mode = localStorage.getItem('gridview-layout') || mode; } catch {}
  if (!LAYOUTS.some(([id]) => id === mode)) mode = 'square';

  const CSS = `
  .gv{position:fixed;inset:0;z-index:2147483646;overflow:auto;background:#0f1012;color:#f2f2f3;font:13px -apple-system,BlinkMacSystemFont,Inter,sans-serif}
  .gv.gv-light{background:#fafafa;color:#1c1c1e}
  .gv-bar{overflow-x:auto;position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:6px;height:52px;padding:0 16px;background:rgba(22,23,26,.86);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-bottom:1px solid rgba(128,128,128,.22)}
  .gv-light .gv-bar{background:rgba(255,255,255,.86)}
  .gv-title{white-space:nowrap;font-size:15px;font-weight:600;margin-right:auto}
  .gv-title small{font-weight:400;opacity:.55;margin-left:10px}
  .gv button{flex:none;font:inherit;color:inherit;border:0;border-radius:8px;min-width:32px;height:32px;padding:0 10px;background:rgba(128,128,128,.16);cursor:pointer}
  .gv button:hover{background:rgba(128,128,128,.32)}
  .gv-stories{display:flex;gap:14px;overflow-x:auto;padding:10px 16px;border-bottom:1px solid rgba(128,128,128,.18)}
  .gv-stories:empty{display:none}
  .gv .gv-story{display:flex;flex:none;flex-direction:column;align-items:center;gap:5px;width:70px;height:auto;padding:0;background:none}
  .gv-story img{width:54px;height:54px;border-radius:50%;object-fit:cover;padding:2px;border:2px solid #7b87f0}
  .gv-story span{max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
  .gv-grid{display:grid;gap:12px;padding:12px;align-items:start}
  .gv-square{gap:2px;padding:2px}
  .gv-tile{overflow:hidden;border-radius:10px;background:rgba(128,128,128,.12);cursor:zoom-in}
  .gv-square .gv-tile{border-radius:0}
  .gv-media{position:relative;aspect-ratio:1;overflow:hidden}
  .gv-info{padding:9px 11px;line-height:1.45;overflow-wrap:anywhere}
  .gv-info b{margin-right:8px}
  .gv-info span{opacity:.55}
  .gv-info p{margin:6px 0 0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}
  .gv-square .gv-info,.gv-brief .gv-info p{display:none}
  .gv-horizontal .gv-tile{display:flex;max-width:920px;width:100%;margin:0 auto}
  .gv-horizontal .gv-media{width:55%;flex:none}
  .gv-horizontal .gv-info{flex:1;padding:16px}
  .gv-horizontal .gv-info p{-webkit-line-clamp:12}
  .gv-bar .gv-on{background:#3e4bc4;color:#fff}
  .gv-media img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}
  .gv-media:hover img{transform:scale(1.045)}
  .gv .gv-media button{position:absolute;right:10px;bottom:10px;color:#fff;background:rgba(0,0,0,.62);opacity:0;transition:opacity .15s}
  .gv .gv-media:hover button,.gv .gv-media button:focus-visible{opacity:1}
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

  const addTile = (url, link, info) => {
    const index = items.push({ url, link }) - 1;
    const tile = el('div');
    tile.className = 'gv-tile';
    const media = el('div');
    media.className = 'gv-media';
    const img = el('img');
    img.src = url;
    media.append(img, button('↓', 'Tải về', () => download(url)));
    const text = el('div');
    text.className = 'gv-info';
    if (info.author) text.append(el('b', '', info.author));
    if (info.time) text.append(el('span', '', info.time));
    if (info.caption) text.append(el('p', '', info.caption));
    tile.onclick = () => show(index);
    tile.append(media);
    if (text.childNodes.length) tile.append(text);
    grid.appendChild(tile);
    overlay.querySelector('small').textContent = `${items.length} ảnh`;
  };

  // Best effort: Instagram's markup is not a public interface, so each field has fallbacks.
  const userFrom = (node) => node?.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1];
  const RESERVED = ['explore', 'reels', 'direct', 'accounts', 'notifications', 'stories', 'p', 'reel'];

  const details = (article) => {
    if (!article) return {};
    const author = [...article.querySelectorAll('header a[href], a[href]')]
      .map(userFrom)
      .find((name) => name && !RESERVED.includes(name));
    const caption = article.querySelector('h1')?.textContent
      || [...article.querySelectorAll('span[dir="auto"]')]
        .map((n) => n.textContent.trim())
        .filter((t) => t.length > 20 && t !== author)
        .sort((x, y) => y.length - x.length)[0];
    const time = article.querySelector('time');
    const date = time?.getAttribute('datetime');
    return {
      author,
      time: time?.textContent.trim() || (date ? new Date(date).toLocaleDateString('vi-VN') : ''),
      caption,
    };
  };

  // Stories are circles with a drawn ring; only the user name is needed to open one.
  const storyList = () => {
    const found = new Map();
    for (const node of document.querySelectorAll('main [role="button"], main button, main [role="menuitem"]')) {
      const img = node.querySelector('img');
      if (!img || !(node.querySelector('canvas') || /story/i.test(node.getAttribute('aria-label') || ''))) continue;
      if (node.closest('article')) continue;
      const name = [node.textContent.trim(), img.alt.split(/['’]s /)[0]]
        .find((t) => /^[\w.]{1,30}$/.test(t));
      if (name && sourceOf(img)) found.set(name, sourceOf(img));
    }
    return found;
  };

  const collectStories = () => {
    for (const [name, url] of storyList()) {
      if (stories.has(name)) continue;
      stories.set(name, url);
      const node = button('', `Story của ${name}`, () => go(`/stories/${encodeURIComponent(name)}/`));
      node.className = 'gv-story';
      const img = el('img');
      img.src = url;
      node.append(img, el('span', '', name));
      tray.appendChild(node);
    }
  };

  // The signed-in user's name, read from the "Profile" link in Instagram's menu.
  const myName = () => {
    const link = [...document.querySelectorAll('a[href]')].find((a) => userFrom(a)
      && a.querySelector('img') && /^(Profile|Trang cá nhân)$/i.test(a.textContent.trim()));
    let name = userFrom(link);
    try {
      if (name) localStorage.setItem('gridview-me', name);
      else name = localStorage.getItem('gridview-me');
    } catch {}
    return name;
  };

  const goMine = (suffix) => {
    const name = myName();
    if (name) return go(`/${name}/${suffix}`);
    remember(false);
    close();
    toast('Chưa nhận ra tài khoản: hãy bấm Trang cá nhân trên menu Instagram');
  };

  // Uses Instagram's own "create" control, which opens its upload dialog.
  const createPost = () => {
    const icon = document.querySelector('svg[aria-label="New post"], svg[aria-label="Bài viết mới"]');
    const control = icon?.closest('a, button, [role="button"], [role="link"]');
    if (overlay) close();
    if (!control) return toast('Không tìm thấy nút Tạo, hãy bấm trên menu Instagram');
    control.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  };

  // Counts only: no names, captions or addresses, so it is safe to send to someone.
  const diagnose = () => {
    const articles = [...document.querySelectorAll('article')];
    const info = articles.map(details);
    const report = [
      'GridView 0.2.0',
      `trang: /${location.pathname.split('/')[1] === 'explore' ? 'explore' : location.pathname === '/' ? '' : '…'}`,
      `bài viết: ${articles.length}`,
      `ảnh lấy được: ${postImages().length}`,
      `có tên: ${info.filter((i) => i.author).length}`,
      `có giờ: ${info.filter((i) => i.time).length}`,
      `có chú thích: ${info.filter((i) => i.caption).length}`,
      `story: ${storyList().size}`,
      `tài khoản: ${myName() ? 'có' : 'không'}`,
      `nút tạo: ${document.querySelector('svg[aria-label="New post"], svg[aria-label="Bài viết mới"]') ? 'có' : 'không'}`,
      `nút vòng story (canvas): ${document.querySelectorAll('main canvas').length}`,
    ].join('\n');
    const box = el('div', 'position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#222;color:#fff;padding:18px;border-radius:12px;font:13px -apple-system');
    const text = el('pre', 'margin:0 0 12px;user-select:text', report);
    const copy = el('button', 'margin-right:8px', 'Sao chép');
    copy.onclick = () => navigator.clipboard.writeText(report).then(() => toast('Đã sao chép'), () => toast('Hãy bôi đen rồi Cmd+C'));
    const done = el('button', '', 'Đóng');
    done.onclick = () => box.remove();
    box.append(text, copy, done);
    document.body.appendChild(box);
  };

  const postImages = () => [...document.querySelectorAll('article img, main a[href*="/p/"] img, main a[href*="/reel/"] img')]
    .filter((img) => img.naturalWidth >= 300 && sourceOf(img));

  // Instagram recycles off-screen posts, so keep what has been seen.
  const collect = () => {
    collectStories();
    for (const img of postImages()) {
      const url = sourceOf(img);
      const key = url.split('?')[0];
      if (seen.has(key)) continue;
      const article = img.closest('article');
      const anchor = img.closest('a[href*="/p/"], a[href*="/reel/"]')
        || article?.querySelector('a[href*="/p/"], a[href*="/reel/"]');
      seen.set(key, true);
      addTile(url, anchor?.href, details(article));
    }
  };

  const loadMore = () => window.scrollBy(0, innerHeight * 1.5);

  const layout = () => {
    if (!grid) return;
    grid.className = `gv-grid gv-${mode}`;
    grid.style.gridTemplateColumns = mode === 'horizontal' ? '1fr' : `repeat(auto-fill,minmax(${size}px,1fr))`;
    for (const node of overlay.querySelectorAll('[data-layout]')) {
      node.classList.toggle('gv-on', node.dataset.layout === mode);
    }
  };

  const setLayout = (id) => {
    mode = id;
    try { localStorage.setItem('gridview-layout', id); } catch {}
    layout();
  };

  const go = (path) => location.assign(path);

  const resize = (delta) => {
    size = Math.min(520, Math.max(140, size + delta));
    layout();
  };

  const close = () => {
    clearInterval(timer);
    overlay?.remove();
    overlay = grid = viewer = null;
    seen.clear();
    stories.clear();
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
    const layouts = LAYOUTS.map(([id, label]) => {
      const node = button(label, `Bố cục ${label}`, () => setLayout(id));
      node.dataset.layout = id;
      return node;
    });
    bar.append(
      button('‹', 'Quay lại', () => history.back()),
      button('⟳', 'Tải lại', () => location.reload()),
      title,
      button('⌂', 'Trang chủ', () => go('/')),
      button('⌕', 'Khám phá', () => go('/explore/')),
      button('▶', 'Reels', () => go('/reels/')),
      button('✉', 'Tin nhắn', () => go('/direct/inbox/')),
      button('♡', 'Thông báo', () => go('/notifications/')),
      button('⚑', 'Đã lưu', () => goMine('saved/')),
      button('⌖', 'Địa điểm', () => go('/explore/locations/')),
      button('☺', 'Trang cá nhân', () => goMine('')),
      button('⊕', 'Đăng bài', createPost),
      el('span', 'width:6px;flex:none'),
      ...layouts,
      el('span', 'width:6px;flex:none'),
      button('−', 'Ô nhỏ hơn', () => resize(-40)),
      button('+', 'Ô lớn hơn', () => resize(40)),
      button('◐', 'Sáng / tối', toggleTheme),
      button('✕', 'Đóng lưới', () => { remember(false); close(); }),
    );
    grid = el('div');
    const more = button('Tải thêm', 'Lấy thêm ảnh', loadMore);
    more.className = 'gv-more';
    tray = el('div');
    tray.className = 'gv-stories';
    overlay.append(bar, tray, grid, more);
    overlay.onscroll = () => {
      if (overlay.scrollTop + overlay.clientHeight > overlay.scrollHeight - 400) loadMore();
    };
    document.body.appendChild(overlay);
    layout();
    collect();
    timer = setInterval(collect, 800);
  };

  // The grid is the main screen on Home and Explore, unless the user closed it.
  const remember = (on) => {
    try { sessionStorage.setItem('gridview-off', on ? '' : '1'); } catch {}
  };
  const wanted = () => {
    try { if (sessionStorage.getItem('gridview-off')) return false; } catch {}
    return location.pathname === '/' || location.pathname.startsWith('/explore');
  };

  // Wait for real posts so the grid never covers the login screen.
  const autoOpen = setInterval(() => {
    if (!overlay && wanted() && postImages().length >= 3) {
      clearInterval(autoOpen);
      open();
    }
  }, 700);

  window.__gridview = {
    layout: setLayout,
    diagnose,
    toast,
    save,
    toggle: () => {
      remember(!overlay);
      if (overlay) close();
      else open();
    },
    resize,
  };
})();
