(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;

  const seen = new Map();
  const seenPosts = new Set();
  const stories = new Map();
  const items = [];

  let shell = null;      // Persistent floating toolbar wrapper (always mounted when logged in)
  let barEl = null;
  let navEl = null;
  let gridLayer = null;  // Full-viewport grid overlay (shown in 'grid' mode only)
  let grid = null;
  let viewer = null;
  let tray = null;
  let contextBar = null; // Optional Search (Explore) or Profile/Section bar
  let countEl = null;
  let moreBtn = null;
  let toggleBtn = null;
  let pauseBtn = null;
  let segWrap = null;
  let zoomWrap = null;
  let timer = null;
  let saveTimer = null;
  let searchPop = null;
  let styled = false;
  let shellMode = 'none'; // 'grid' | 'page' | 'none'
  let lastPath = location.pathname;
  let size = 260;
  let current = 0;
  let lastLoadAt = 0;
  let lastCountAtLoad = 0;
  let stallCount = 0;
  let loadingMore = false;
  let reportedUser = '';
  let paused = false;
  try { paused = sessionStorage.getItem('gridview-paused') === '1'; } catch {}
  const MAX_AUTO_STALLS = 8;
  const MAX_CACHE_ITEMS = 120;

  let dark = true;
  try { dark = localStorage.getItem('gridview-theme') !== 'light'; } catch {}

  const LAYOUTS = [
    ['square', 'Vuông'],
    ['brief', 'Gọn'],
    ['vertical', 'Dọc'],
    ['horizontal', 'Ngang'],
  ];
  let mode = 'square';
  try { mode = localStorage.getItem('gridview-layout') || mode; } catch {}
  if (!LAYOUTS.some(([id]) => id === mode)) mode = 'square';

  const RESERVED = [
    'explore', 'reels', 'direct', 'accounts', 'notifications', 'stories',
    'p', 'reel', 'tv', 'about', 'legal', 'privacy', 'terms', 'press',
    'api', 'developer', 'directory', 'challenge', 'oauth', 'session',
  ];

  // Design tokens: neutral slate-graphite surfaces + complementary teal / coral-amber accents + Liquid Glass chrome.
  // All overlay elements use <div> + ARIA roles so Instagram's CSS for main/header/nav/article never leaks in.
  const CSS = `
  .gv-vars{
    --gv-bg:#0c0e12;
    --gv-surface:#13161c;
    --gv-surface-raised:#1a1e26;
    --gv-text:#eef1f5;
    --gv-text-2:#bcc4d0;
    --gv-muted:#8a94a6;
    --gv-hairline:rgba(238,241,245,.08);
    --gv-accent:#2dd4bf;
    --gv-accent-ink:#04201c;
    --gv-accent-text:#5eead4;
    --gv-accent-soft:rgba(45,212,191,.16);
    --gv-comp:#e6866a;
    --gv-glass:rgba(19,22,28,.68);
    --gv-glass-strong:rgba(19,22,28,.86);
    --gv-chip:rgba(255,255,255,.06);
    --gv-chip-hover:rgba(255,255,255,.12);
    --gv-rim:rgba(255,255,255,.12);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(255,255,255,.03);
    --gv-shadow:0 12px 32px rgba(0,0,0,.44),0 2px 6px rgba(0,0,0,.28);
    --gv-card-shadow:0 2px 8px rgba(0,0,0,.22);
    --gv-viewer-bg:rgba(9,11,15,.88);
    --gv-ease:cubic-bezier(0.22,1,0.36,1);
    font:400 13px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    -webkit-font-smoothing:antialiased;
    color:var(--gv-text);
  }
  .gv-vars.gv-light{
    --gv-bg:#f5f6f8;
    --gv-surface:#ffffff;
    --gv-surface-raised:#eceff3;
    --gv-text:#111622;
    --gv-text-2:#475162;
    --gv-muted:#606b7e;
    --gv-hairline:rgba(17,22,34,.08);
    --gv-accent:#0f766e;
    --gv-accent-ink:#ffffff;
    --gv-accent-text:#0f766e;
    --gv-accent-soft:rgba(15,118,110,.11);
    --gv-comp:#c85c42;
    --gv-glass:rgba(255,255,255,.72);
    --gv-glass-strong:rgba(255,255,255,.88);
    --gv-chip:rgba(17,22,34,.05);
    --gv-chip-hover:rgba(17,22,34,.10);
    --gv-rim:rgba(17,22,34,.10);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 0 rgba(17,22,34,.04);
    --gv-shadow:0 8px 24px rgba(17,22,34,.07),0 1px 3px rgba(17,22,34,.05);
    --gv-card-shadow:0 1px 3px rgba(17,22,34,.05),0 6px 18px rgba(17,22,34,.04);
    --gv-viewer-bg:rgba(244,246,249,.88);
  }
  .gv-vars *,.gv-vars *::before,.gv-vars *::after{box-sizing:border-box}

  /* Page-mode integration: keep native Instagram views framed cleanly below the persistent toolbar */
  body.gv-page-active{
    padding-top:76px !important;
  }
  body.gv-page-stories{
    padding-top:0 !important;
  }
  /* Clean Grids-style post detail view on /p/<code>/ and /reel/<code>/ */
  body.gv-post-detail{
    padding-top:76px !important;
    background:#f5f6f8 !important;
  }
  body.gv-post-detail.gv-dark-bg{
    background:#0c0e12 !important;
  }
  .gv-ig-hide{
    display:none !important;
  }
  body.gv-post-detail main{
    margin-left:auto !important;margin-right:auto !important;
  }

  /* Floating Grids-style Search Popover */
  .gv-search-pop{
    position:fixed;top:74px;left:50%;transform:translateX(-50%);
    z-index:2147483647;width:min(420px,calc(100vw - 32px));
    padding:12px;border-radius:16px;
    background:var(--gv-glass-strong);
    backdrop-filter:blur(28px) saturate(180%);
    -webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-shadow),var(--gv-specular);
    display:flex;flex-direction:column;gap:10px;
    animation:gv-fade 150ms var(--gv-ease);
  }
  .gv-search-tabs{
    display:grid;grid-template-columns:repeat(4,1fr);gap:4px;
    padding:3px;border-radius:10px;
    background:var(--gv-chip);border:1px solid var(--gv-hairline);
  }
  .gv-vars .gv-stab{
    height:28px;padding:0 6px;font-size:12px;border-radius:7px;color:var(--gv-muted);
  }
  .gv-vars .gv-stab-on{
    background:var(--gv-accent);color:var(--gv-accent-ink);
  }
  .gv-search-hint{
    font-size:12px;color:var(--gv-muted);padding:0 2px;
    display:flex;align-items:center;justify-content:space-between;gap:8px;
  }

  /* Persistent Floating Liquid Glass toolbar */
  .gv-shell{
    position:fixed;top:0;left:0;right:0;z-index:2147483647;
    padding:12px 16px 8px;
    pointer-events:none;
  }
  .gv-bar{
    pointer-events:auto;
    display:flex;align-items:center;justify-content:space-between;gap:12px;
    max-width:1600px;margin:0 auto;min-height:52px;padding:6px 8px;
    overflow-x:auto;scrollbar-width:none;
    border-radius:16px;
    background:var(--gv-glass);
    backdrop-filter:blur(28px) saturate(180%);
    -webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-shadow),var(--gv-specular);
  }
  .gv-bar::-webkit-scrollbar{display:none}
  .gv-shell.gv-page-mode .gv-grid-only{display:none}
  .gv-shell.gv-story-mode .gv-bar{
    max-width:fit-content;margin:0 auto 0 16px;
    background:rgba(19,22,28,.74);
  }
  .gv-group{display:flex;align-items:center;gap:4px;flex:none}
  .gv-capsule{
    display:flex;align-items:center;gap:2px;flex:none;
    padding:4px;border-radius:12px;
    background:var(--gv-chip);
    border:1px solid var(--gv-hairline);
  }
  .gv-brand{
    display:flex;align-items:center;gap:8px;flex:none;
    padding:0 8px 0 4px;margin-right:4px;
  }
  .gv-mark{display:block;flex:none;color:var(--gv-text)}
  .gv-title{
    font-size:15px;font-weight:600;letter-spacing:-0.01em;
    color:var(--gv-text);white-space:nowrap;line-height:1;
  }
  .gv-count{
    font-size:12px;font-weight:500;color:var(--gv-muted);
    font-variant-numeric:tabular-nums;white-space:nowrap;
    padding:2px 8px;border-radius:8px;
    background:var(--gv-chip);border:1px solid var(--gv-hairline);
  }
  .gv-divider{width:1px;height:20px;flex:none;background:var(--gv-hairline);margin:0 4px}

  /* Buttons & controls */
  .gv-vars button{
    display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;
    font:500 13px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    color:var(--gv-text-2);
    border:1px solid transparent;border-radius:8px;
    min-width:32px;height:32px;padding:0 8px;
    background:transparent;cursor:pointer;
    transition:background-color 150ms var(--gv-ease),border-color 150ms var(--gv-ease),color 150ms var(--gv-ease),transform 120ms var(--gv-ease);
  }
  .gv-vars button:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars button:active{transform:scale(0.96)}
  .gv-vars button:focus-visible{outline:2px solid var(--gv-accent);outline-offset:2px}
  .gv-vars button svg{display:block;flex:none}
  .gv-vars .gv-icon-btn{width:32px;padding:0}
  .gv-vars .gv-btn-soft{background:var(--gv-chip);border-color:var(--gv-hairline);color:var(--gv-text-2)}
  .gv-vars .gv-btn-soft:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars .gv-btn-create{color:var(--gv-accent-text)}
  .gv-vars .gv-btn-create:hover{background:var(--gv-accent-soft);color:var(--gv-accent-text)}
  .gv-vars .gv-btn-paused{
    background:color-mix(in srgb,var(--gv-comp) 18%,transparent);
    border-color:color-mix(in srgb,var(--gv-comp) 42%,transparent);
    color:var(--gv-comp);
  }
  .gv-vars .gv-btn-paused:hover{
    background:color-mix(in srgb,var(--gv-comp) 26%,transparent);
    color:var(--gv-comp);
  }
  .gv-bar .gv-nav-active{
    background:var(--gv-accent-soft);
    color:var(--gv-accent-text);
    border-color:color-mix(in srgb,var(--gv-accent) 30%,transparent);
  }
  .gv-bar .gv-seg{
    height:28px;padding:0 12px;border-radius:8px;
    font-size:12px;font-weight:500;color:var(--gv-muted);white-space:nowrap;
  }
  .gv-bar .gv-seg:hover{color:var(--gv-text);background:var(--gv-chip-hover)}
  .gv-bar .gv-on{
    background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.22);
  }
  .gv-bar .gv-on:hover{background:var(--gv-accent);color:var(--gv-accent-ink);opacity:.92}

  /* Full-screen Grid Layer (leaves 76px room at top for the persistent toolbar) */
  .gv-layer{
    position:fixed;inset:0;z-index:2147483645;
    overflow:auto;padding-top:76px;
    background:var(--gv-bg);color:var(--gv-text);
  }

  /* Context bar (Search on Explore, Tabs/Info on Profile or Saved) */
  .gv-context-wrap{max-width:1600px;margin:0 auto;padding:4px 16px 8px}
  .gv-context-wrap:empty{display:none}
  .gv-context{
    display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;
    padding:10px 14px;border-radius:14px;
    background:var(--gv-surface);border:1px solid var(--gv-hairline);
  }
  .gv-search-form{display:flex;align-items:center;gap:8px;flex:1;min-width:220px;max-width:460px}
  .gv-search-box{
    display:flex;align-items:center;gap:8px;flex:1;height:34px;padding:0 12px;
    border-radius:10px;background:var(--gv-chip);border:1px solid var(--gv-hairline);
    color:var(--gv-muted);
  }
  .gv-search-box:focus-within{border-color:var(--gv-accent);color:var(--gv-text)}
  .gv-search-input{
    flex:1;min-width:0;border:0;outline:0;background:transparent;
    font:400 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
    color:var(--gv-text);
  }
  .gv-search-input::placeholder{color:var(--gv-muted)}
  .gv-profile-head{display:flex;align-items:center;gap:12px;min-width:0}
  .gv-profile-avatar{
    width:36px;height:36px;border-radius:50%;object-fit:cover;flex:none;
    border:1px solid var(--gv-hairline);
  }
  .gv-profile-name{font-size:15px;font-weight:600;color:var(--gv-text);white-space:nowrap}
  .gv-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
  .gv-tabs .gv-tab{height:28px;padding:0 12px;font-size:12px;border-radius:8px;color:var(--gv-muted)}
  .gv-tabs .gv-tab-active{background:var(--gv-accent-soft);color:var(--gv-accent-text)}

  /* Stories strip */
  .gv-stories-wrap{max-width:1600px;margin:0 auto;padding:4px 16px 12px}
  .gv-stories-wrap:has(.gv-stories:empty){display:none}
  .gv-stories{
    display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;
    padding:12px 16px;border-radius:16px;
    background:var(--gv-surface);border:1px solid var(--gv-hairline);
  }
  .gv-stories::-webkit-scrollbar{display:none}
  .gv-stories:empty{display:none}
  .gv-vars .gv-story{
    display:flex;flex:none;flex-direction:column;align-items:center;gap:6px;
    width:84px;height:auto;padding:4px 2px;background:none;border:0;border-radius:12px;
  }
  .gv-vars .gv-story:hover{background:var(--gv-chip)}
  .gv-story-ring{
    width:60px;height:60px;border-radius:50%;padding:2px;
    background:linear-gradient(135deg,var(--gv-accent),var(--gv-comp));
    display:flex;align-items:center;justify-content:center;
  }
  .gv-story-ring img{
    width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;
    border:2px solid var(--gv-surface);
  }
  .gv-story > span:last-child{
    max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    font-size:12px;font-weight:400;color:var(--gv-text-2);line-height:1.25;
  }

  /* Main grid canvas (uses div, NOT <main>, so Instagram CSS never leaks in) */
  .gv-main{max-width:1600px;margin:0 auto;padding:4px 16px 32px;min-height:0}
  .gv-main.gv-main-square{padding:0 16px 32px}
  .gv-grid{display:grid;gap:16px;align-items:stretch}
  .gv-square{gap:4px}
  .gv-tile{
    position:relative;overflow:hidden;border-radius:14px;
    display:flex;flex-direction:column;
    background:var(--gv-surface);border:1px solid var(--gv-hairline);
    box-shadow:var(--gv-card-shadow);cursor:zoom-in;
    transition:border-color 180ms var(--gv-ease),transform 180ms var(--gv-ease),opacity 220ms var(--gv-ease);
  }
  .gv-tile:hover{border-color:color-mix(in srgb,var(--gv-accent) 36%,var(--gv-hairline))}
  .gv-square .gv-tile{border-radius:6px;border:0;box-shadow:none;background:var(--gv-surface)}
  .gv-media{position:relative;aspect-ratio:1;overflow:hidden;background:var(--gv-surface-raised)}
  .gv-vertical .gv-media{aspect-ratio:4/5}
  .gv-media img,.gv-media video{
    width:100%;height:100%;object-fit:cover;display:block;
    transition:transform 280ms var(--gv-ease),opacity 180ms var(--gv-ease);
  }
  .gv-media:hover img{transform:scale(1.02)}
  .gv-badges{position:absolute;top:8px;right:8px;display:flex;gap:4px;pointer-events:none}
  .gv-badge{
    width:26px;height:26px;border-radius:8px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(12,14,18,.56);color:#f1f5f9;
    backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
    border:1px solid rgba(255,255,255,.16);
  }
  .gv-vars .gv-dl-btn{
    position:absolute;right:8px;bottom:8px;
    width:32px;height:32px;padding:0;border-radius:10px;
    background:rgba(12,14,18,.68);color:#f1f5f9;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border:1px solid rgba(255,255,255,.20);
    opacity:0;transform:translateY(2px);
    transition:opacity 160ms var(--gv-ease),transform 160ms var(--gv-ease),background-color 140ms var(--gv-ease);
  }
  .gv-vars .gv-media:hover .gv-dl-btn,.gv-vars .gv-dl-btn:focus-visible{opacity:1;transform:translateY(0)}
  .gv-vars .gv-dl-btn:hover{background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent}

  /* Metadata panel */
  .gv-info{flex:1;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-wrap:anywhere}
  .gv-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:20px}
  .gv-author{font-size:13px;font-weight:600;color:var(--gv-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gv-time{font-size:12px;font-weight:400;color:var(--gv-muted);font-variant-numeric:tabular-nums;white-space:nowrap;flex:none}
  .gv-caption{
    margin:0;font-size:13px;line-height:1.5;color:var(--gv-text-2);
    display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;
  }
  .gv-square .gv-info,.gv-brief .gv-caption{display:none}
  .gv-brief .gv-info{padding:10px 12px;gap:6px}

  /* Post interaction bar (Like / Comment / Share / Save) */
  .gv-actions-row{
    display:flex;align-items:center;justify-content:space-between;gap:4px;
    padding-top:8px;border-top:1px solid var(--gv-hairline);
  }
  .gv-actions-left,.gv-actions-right{display:flex;align-items:center;gap:2px}
  .gv-vars .gv-act{
    height:28px;min-width:28px;padding:0 6px;border-radius:8px;gap:4px;
    font-size:12px;font-weight:500;color:var(--gv-muted);
    font-variant-numeric:tabular-nums;
  }
  .gv-vars .gv-act:hover{background:var(--gv-chip-hover);color:var(--gv-text)}
  .gv-vars .gv-act-liked{color:var(--gv-comp)}
  .gv-vars .gv-act-liked svg{fill:var(--gv-comp);stroke:var(--gv-comp)}
  .gv-vars .gv-act-liked:hover{color:var(--gv-comp);background:color-mix(in srgb,var(--gv-comp) 14%,transparent)}
  .gv-vars .gv-act-saved{color:var(--gv-accent-text)}
  .gv-vars .gv-act-saved svg{fill:var(--gv-accent);stroke:var(--gv-accent)}
  .gv-vars .gv-act-saved:hover{color:var(--gv-accent-text);background:var(--gv-accent-soft)}
  .gv-brief .gv-actions-row{padding-top:6px}

  /* Horizontal editorial split layout */
  .gv-horizontal{gap:20px}
  .gv-horizontal .gv-tile{
    display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);
    max-width:820px;width:100%;margin:0 auto;align-items:stretch;
  }
  .gv-horizontal .gv-media{width:100%;height:100%;aspect-ratio:4/3}
  .gv-horizontal .gv-info{
    padding:20px 24px;justify-content:space-between;gap:16px;
    border-left:1px solid var(--gv-hairline);
  }
  .gv-horizontal .gv-info-top{display:flex;flex-direction:column;gap:12px}
  .gv-horizontal .gv-author{font-size:14px}
  .gv-horizontal .gv-caption{-webkit-line-clamp:12;line-height:1.6}
  .gv-horizontal .gv-actions-row{padding-top:12px}
  .gv-empty-meta{font-size:12px;color:var(--gv-muted)}

  /* Load more status button */
  .gv-vars .gv-more{
    display:flex;margin:20px auto 8px;height:36px;padding:0 20px;border-radius:12px;
    background:var(--gv-glass);color:var(--gv-text-2);
    backdrop-filter:blur(20px) saturate(160%);
    -webkit-backdrop-filter:blur(20px) saturate(160%);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-specular);
  }
  .gv-vars .gv-more:hover{background:var(--gv-chip-hover);color:var(--gv-text)}

  /* Empty state inside grid when page is still loading */
  .gv-empty-state{
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
    padding:64px 24px;text-align:center;color:var(--gv-muted);
  }
  .gv-empty-state strong{font-size:14px;font-weight:500;color:var(--gv-text-2)}

  /* Lightbox / Post Detail Modal (Liquid Glass split card, no page jump) */
  .gv-viewer{
    position:fixed;inset:0;z-index:2147483647;
    display:flex;align-items:center;justify-content:center;
    padding:28px;background:var(--gv-viewer-bg);
    backdrop-filter:blur(28px) saturate(150%);
    -webkit-backdrop-filter:blur(28px) saturate(150%);
    color:var(--gv-text);animation:gv-fade 180ms var(--gv-ease);
  }
  .gv-modal-post{
    display:grid;grid-template-columns:minmax(0,1.45fr) minmax(300px,380px);
    width:min(1080px,100%);height:min(760px,calc(100vh - 56px));
    overflow:hidden;border-radius:20px;
    background:var(--gv-surface);border:1px solid var(--gv-rim);
    box-shadow:var(--gv-shadow),var(--gv-specular);
  }
  .gv-modal-media{
    position:relative;min-width:0;min-height:0;
    background:#07080b;
    display:flex;align-items:center;justify-content:center;
  }
  .gv-modal-media img,.gv-modal-media video{
    width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;display:block;
  }
  .gv-nav-arrow{
    position:absolute;top:50%;transform:translateY(-50%);
    width:36px;height:36px;padding:0;border-radius:50%;
    background:rgba(19,22,28,.64);color:#f1f5f9;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border:1px solid rgba(255,255,255,.16);
  }
  .gv-nav-arrow:hover{background:rgba(19,22,28,.86);color:#fff}
  .gv-nav-prev{left:12px}
  .gv-nav-next{right:12px}
  .gv-modal-side{
    display:flex;flex-direction:column;min-width:0;min-height:0;
    border-left:1px solid var(--gv-hairline);
    background:var(--gv-surface);
  }
  .gv-modal-header{
    display:flex;align-items:center;justify-content:space-between;gap:10px;
    padding:14px 16px;border-bottom:1px solid var(--gv-hairline);
  }
  .gv-modal-author{display:flex;align-items:center;gap:8px;min-width:0}
  .gv-modal-body{
    flex:1;min-height:0;overflow:auto;
    padding:16px;display:flex;flex-direction:column;gap:12px;
  }
  .gv-modal-caption{
    margin:0;font-size:13.5px;line-height:1.6;color:var(--gv-text-2);
    white-space:pre-wrap;overflow-wrap:anywhere;
  }
  .gv-modal-comments{
    display:flex;flex-direction:column;gap:10px;
    padding-top:12px;border-top:1px solid var(--gv-hairline);
  }
  .gv-modal-comment{font-size:13px;line-height:1.45;color:var(--gv-text-2);overflow-wrap:anywhere}
  .gv-modal-comment b{color:var(--gv-text);font-weight:600;margin-right:6px}
  .gv-modal-comment .gv-time{margin-left:6px;font-size:11px}
  .gv-modal-foot{
    display:flex;flex-direction:column;gap:10px;
    padding:12px 16px 14px;border-top:1px solid var(--gv-hairline);
    background:var(--gv-surface);
  }
  .gv-modal-actions-bar{
    display:flex;align-items:center;justify-content:space-between;gap:4px;
  }
  .gv-comment-form{
    display:flex;align-items:center;gap:8px;
  }
  .gv-comment-input{
    flex:1;min-width:0;height:36px;padding:0 12px;
    border-radius:10px;background:var(--gv-chip);
    border:1px solid var(--gv-hairline);outline:0;
    font:400 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
    color:var(--gv-text);
  }
  .gv-comment-input:focus{border-color:var(--gv-accent)}
  .gv-comment-input::placeholder{color:var(--gv-muted)}
  .gv-vars .gv-comment-send{
    height:36px;padding:0 14px;border-radius:10px;
    background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent;
  }
  .gv-vars .gv-comment-send:hover{background:var(--gv-accent);color:var(--gv-accent-ink);opacity:.92}
  .gv-modal-sublink{
    display:flex;align-items:center;justify-content:space-between;gap:8px;
    font-size:12px;color:var(--gv-muted);
  }
  .gv-vars .gv-link-btn{
    height:26px;padding:0 8px;border-radius:6px;font-size:12px;color:var(--gv-accent-text);
  }
  .gv-vars .gv-link-btn:hover{background:var(--gv-accent-soft);color:var(--gv-accent-text)}
  .gv-kbd{
    display:inline-flex;align-items:center;justify-content:center;
    font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
    color:var(--gv-muted);background:var(--gv-chip);
    border:1px solid var(--gv-hairline);border-radius:5px;
    padding:3px 5px;margin-left:2px;
  }
  .gv-primary .gv-kbd{color:var(--gv-accent-ink);background:rgba(0,0,0,.12);border-color:rgba(0,0,0,.12)}
  @media (max-width:780px){
    .gv-modal-post{grid-template-columns:1fr;grid-template-rows:minmax(220px,46%) 1fr;height:calc(100vh - 32px)}
    .gv-modal-side{border-left:0;border-top:1px solid var(--gv-hairline)}
  }

  /* Toast & Diagnose modal */
  .gv-toast{
    position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;
    display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;
    background:rgba(19,22,28,.88);color:#eef1f5;
    backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);
    border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 32px rgba(0,0,0,.38);
    font:500 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
    animation:gv-rise 200ms cubic-bezier(0.22,1,0.36,1);
  }
  .gv-modal{
    position:fixed;top:84px;left:50%;transform:translateX(-50%);z-index:2147483647;
    min-width:320px;max-width:90vw;padding:18px;border-radius:16px;
    background:rgba(19,22,28,.92);color:#eef1f5;
    backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);
    border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 44px rgba(0,0,0,.46);
    font:400 13px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
  }
  .gv-modal pre{
    margin:0 0 14px;padding:12px;border-radius:10px;
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);
    font:400 12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;
    user-select:text;white-space:pre-wrap;
  }
  .gv-modal-actions{display:flex;gap:8px;justify-content:flex-end}
  .gv-modal button{
    height:32px;padding:0 14px;border-radius:8px;border:1px solid rgba(255,255,255,.14);
    background:rgba(255,255,255,.08);color:#eef1f5;font:500 13px/1 -apple-system,sans-serif;cursor:pointer;
  }
  .gv-modal button.gv-modal-primary{background:#2dd4bf;color:#04201c;border-color:transparent}

  @keyframes gv-fade{from{opacity:0}to{opacity:1}}
  @keyframes gv-rise{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}

  @media (max-width:780px){
    .gv-horizontal .gv-tile{grid-template-columns:1fr}
    .gv-horizontal .gv-info{border-left:0;border-top:1px solid var(--gv-hairline)}
    .gv-count,.gv-kbd{display:none}
  }
  @media (prefers-reduced-transparency:reduce){
    .gv-bar,.gv-dock,.gv-viewer,.gv-viewer-head,.gv-vars .gv-more,.gv-toast,.gv-modal{
      backdrop-filter:none;-webkit-backdrop-filter:none;background:var(--gv-surface);
    }
    .gv-viewer{background:var(--gv-bg)}
    .gv-toast,.gv-modal{background:#13161c}
  }
  @media (prefers-reduced-motion:reduce){
    .gv-vars *,.gv-toast,.gv-viewer{transition:none !important;animation:none !important}
  }`;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    back: [['path', { d: 'm15 18-6-6 6-6' }]],
    reload: [['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }], ['path', { d: 'M3 3v5h5' }]],
    home: [
      ['path', { d: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' }],
      ['path', { d: 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
    ],
    explore: [['circle', { cx: '11', cy: '11', r: '7' }], ['path', { d: 'm20 20-3.5-3.5' }]],
    reels: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '4' }],
      ['path', { d: 'M3 9h18' }], ['path', { d: 'm10 13 5 3-5 3z' }],
    ],
    messages: [['path', { d: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z' }]],
    notifications: [['path', { d: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z' }]],
    saved: [['path', { d: 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z' }]],
    places: [
      ['path', { d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' }],
      ['circle', { cx: '12', cy: '10', r: '3' }],
    ],
    profile: [['circle', { cx: '12', cy: '8', r: '4' }], ['path', { d: 'M20 21a8 8 0 0 0-16 0' }]],
    create: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '5' }],
      ['path', { d: 'M12 8v8' }], ['path', { d: 'M8 12h8' }],
    ],
    grid: [
      ['rect', { x: '3', y: '3', width: '7', height: '7', rx: '1.5' }],
      ['rect', { x: '14', y: '3', width: '7', height: '7', rx: '1.5' }],
      ['rect', { x: '3', y: '14', width: '7', height: '7', rx: '1.5' }],
      ['rect', { x: '14', y: '14', width: '7', height: '7', rx: '1.5' }],
    ],
    minus: [['path', { d: 'M5 12h14' }]],
    plus: [['path', { d: 'M12 5v14' }], ['path', { d: 'M5 12h14' }]],
    sun: [
      ['circle', { cx: '12', cy: '12', r: '4' }],
      ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }],
    ],
    moon: [['path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' }]],
    close: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
    download: [['path', { d: 'M12 3v12' }], ['path', { d: 'm7 10 5 5 5-5' }], ['path', { d: 'M5 20h14' }]],
    external: [
      ['path', { d: 'M15 3h6v6' }], ['path', { d: 'M10 14 21 3' }],
      ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }],
    ],
    next: [['path', { d: 'm9 18 6-6-6-6' }]],
    carousel: [['rect', { x: '7', y: '7', width: '13', height: '13', rx: '2' }], ['path', { d: 'M4 15V6a2 2 0 0 1 2-2h9' }]],
    video: [['polygon', { points: '6 4 20 12 6 20 6 4' }]],
    share: [
      ['path', { d: 'm22 2-7 20-4-9-9-4Z' }],
      ['path', { d: 'M22 2 11 13' }],
    ],
    repost: [
      ['path', { d: 'm17 2 4 4-4 4' }],
      ['path', { d: 'M3 11v-1a4 4 0 0 1 4-4h14' }],
      ['path', { d: 'm7 22-4-4 4-4' }],
      ['path', { d: 'M21 13v1a4 4 0 0 1-4 4H3' }],
    ],
    pause: [
      ['rect', { x: '6', y: '4', width: '4', height: '16', rx: '1' }],
      ['rect', { x: '14', y: '4', width: '4', height: '16', rx: '1' }],
    ],
    play: [['polygon', { points: '6 4 20 12 6 20 6 4' }]],
  };

  const icon = (name, sizePx = 16, stroke = 1.65) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(sizePx));
    svg.setAttribute('height', String(sizePx));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', String(stroke));
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of ICONS[name] || []) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.appendChild(node);
    }
    return svg;
  };

  const brandMark = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('gv-mark');
    for (const [x, y, w, h, fill, op] of [
      [2, 2, 7, 7, 'currentColor', '0.88'],
      [11, 2, 7, 7, 'var(--gv-accent)', '1'],
      [2, 11, 7, 7, 'currentColor', '0.45'],
      [11, 11, 7, 7, 'currentColor', '0.72'],
    ]) {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(h));
      r.setAttribute('rx', '2');
      r.setAttribute('fill', fill);
      r.setAttribute('fill-opacity', op);
      svg.appendChild(r);
    }
    return svg;
  };

  const addStyles = () => {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch {
      const style = document.createElement('style');
      style.textContent = CSS;
      document.head.appendChild(style);
    }
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null && text !== '') node.textContent = text;
    return node;
  };

  const toast = (message) => {
    const box = el('div', 'gv-toast', message);
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2800);
  };

  const sourceOf = (media) => {
    if (!media) return null;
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

  const button = ({ iconName, label, title, cls = '', kbd = '', onclick }) => {
    const node = el('button', cls);
    node.type = 'button';
    if (title) {
      node.title = title;
      node.setAttribute('aria-label', title);
    }
    if (iconName) node.appendChild(icon(iconName, 16));
    if (label) node.appendChild(el('span', '', label));
    if (kbd) node.appendChild(el('span', 'gv-kbd', kbd));
    node.onclick = (e) => { e.stopPropagation(); onclick(); };
    return node;
  };

  const userFrom = (node) => {
    const raw = node?.getAttribute('href');
    if (!raw) return null;
    const path = raw.split('?')[0];
    return path.match(/^\/([\w.]{1,30})\/?$/)?.[1] || null;
  };

  const isAuthPage = () => {
    const p = location.pathname;
    if (p.startsWith('/accounts/login') || p.startsWith('/challenge') || p.startsWith('/consent')) return true;
    return Boolean(document.querySelector('input[name="password"]'));
  };

  const profilePathMatch = (p = location.pathname) => {
    const parts = p.split('/').filter(Boolean);
    if (parts.length === 0 || RESERVED.includes(parts[0].toLowerCase())) return null;
    if (parts.length === 1) return { user: parts[0], tab: 'posts' };
    if (parts.length === 2 && ['saved', 'reels', 'tagged'].includes(parts[1])) {
      return { user: parts[0], tab: parts[1] };
    }
    return null;
  };

  // Grid mode covers Home, Explore (except directory index), Tags, Profiles, and Saved.
  const routeKind = (p = location.pathname) => {
    if (p.startsWith('/stories')) return 'story';
    if (p.startsWith('/direct') || p.startsWith('/notifications') || p.startsWith('/accounts')) return 'page';
    if (/^\/(?:p|reel|tv)\//.test(p)) return 'page';
    if (p.startsWith('/reels')) return 'page';
    if (p === '/explore/locations/' || p === '/explore/locations') return 'page';
    if (p === '/' || p.startsWith('/explore')) return 'grid';
    if (profilePathMatch(p)) return 'grid';
    return 'page';
  };

  const gridOffForRoute = () => {
    try { return sessionStorage.getItem('gridview-off') === '1'; } catch { return false; }
  };
  const rememberGrid = (on) => {
    try { sessionStorage.setItem('gridview-off', on ? '' : '1'); } catch {}
  };

  const updateCount = () => {
    if (!countEl) return;
    countEl.textContent = `${items.length} ảnh`;
  };

  const save = () => {
    if (viewer) return download(items[current]?.videoUrl || items[current]?.url);
    const best = [...document.querySelectorAll('img,video')]
      .filter((m) => !gridLayer?.contains(m) && !shell?.contains(m) && visibleArea(m) > 40000)
      .sort((a, b) => visibleArea(b) - visibleArea(a))[0];
    if (shellMode === 'grid') return toast('Mở một ảnh hoặc bấm nút tải trên ô');
    if (!best) return toast('Không thấy ảnh hay video nào');
    download(sourceOf(best));
  };

  const hideViewer = () => {
    viewer?.remove();
    viewer = null;
  };

  const showViewer = (index, focusComment = false) => {
    if (!items.length) return;
    hideViewer();
    current = (index + items.length) % items.length;
    const item = items[current];
    viewer = el('div', dark ? 'gv-vars gv-viewer' : 'gv-vars gv-light gv-viewer');
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.onclick = (e) => { if (e.target === viewer) hideViewer(); };

    const card = el('div', 'gv-modal-post');

    // Left: media frame with floating prev/next controls
    const mediaBox = el('div', 'gv-modal-media');
    if (item.isVideo && item.videoUrl) {
      const video = document.createElement('video');
      video.src = item.videoUrl;
      video.poster = item.url;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      mediaBox.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.info?.author ? `Ảnh của ${item.info.author}` : 'Ảnh Instagram';
      mediaBox.appendChild(img);
    }
    if (items.length > 1) {
      mediaBox.append(
        button({ iconName: 'back', cls: 'gv-nav-arrow gv-nav-prev', title: 'Ảnh trước (←)', onclick: () => showViewer(current - 1) }),
        button({ iconName: 'next', cls: 'gv-nav-arrow gv-nav-next', title: 'Ảnh sau (→)', onclick: () => showViewer(current + 1) }),
      );
    }

    // Right: author, full caption, actions, and inline comment form
    const side = el('div', 'gv-modal-side');
    const head = el('div', 'gv-modal-header');
    const authorBox = el('div', 'gv-modal-author');
    authorBox.append(
      el('span', 'gv-author', item.info?.author ? `@${item.info.author}` : 'Instagram'),
      el('span', 'gv-time', item.info?.time || `${current + 1} / ${items.length}`),
    );
    head.append(authorBox, button({ iconName: 'close', cls: 'gv-icon-btn', title: 'Đóng (Esc)', onclick: hideViewer }));

    const body = el('div', 'gv-modal-body');
    if (item.info?.caption) body.appendChild(el('p', 'gv-modal-caption', item.info.caption));
    else body.appendChild(el('span', 'gv-empty-meta', 'Không có chú thích cho bài viết này'));

    const liveComments = readComments(findArticleFor(item), item.info?.author, item.info?.caption);
    if (liveComments.length) {
      const list = el('div', 'gv-modal-comments');
      for (const c of liveComments) {
        const row = el('div', 'gv-modal-comment');
        if (c.author) row.appendChild(el('b', '', c.author));
        row.appendChild(document.createTextNode(c.text));
        if (c.time) row.appendChild(el('span', 'gv-time', c.time));
        list.appendChild(row);
      }
      body.appendChild(list);
    }

    const foot = el('div', 'gv-modal-foot');
    const actBar = el('div', 'gv-modal-actions-bar');
    const leftActs = el('div', 'gv-actions-left');
    const rightActs = el('div', 'gv-actions-right');

    const likeDock = button({
      iconName: 'notifications',
      label: item.likes || '',
      cls: `gv-act ${item.liked ? 'gv-act-liked' : ''}`.trim(),
      title: item.liked ? 'Bỏ thích' : 'Thích bài viết',
      onclick: () => triggerPostAction(item, 'like', likeDock),
    });
    const commentDock = button({
      iconName: 'messages',
      label: item.comments || '',
      cls: 'gv-act',
      title: 'Nhập bình luận',
      onclick: () => commentInput.focus(),
    });
    const shareDock = button({
      iconName: 'share',
      label: item.shares || '',
      cls: 'gv-act',
      title: 'Sao chép liên kết chia sẻ',
      onclick: () => triggerPostAction(item, 'share', shareDock),
    });
    leftActs.append(likeDock, commentDock, shareDock);
    if (item.hasRepost) {
      const repostDock = button({
        iconName: 'repost',
        label: item.reposts || '',
        cls: 'gv-act',
        title: 'Đăng lại',
        onclick: () => triggerPostAction(item, 'repost', repostDock),
      });
      leftActs.appendChild(repostDock);
    }

    const saveDock = button({
      iconName: 'saved',
      cls: `gv-act ${item.saved ? 'gv-act-saved' : ''}`.trim(),
      title: item.saved ? 'Bỏ lưu' : 'Lưu bài viết',
      onclick: () => triggerPostAction(item, 'save', saveDock),
    });
    const dlDock = button({
      iconName: 'download',
      cls: 'gv-act',
      title: 'Tải về Downloads (⌘S)',
      onclick: () => download(item.videoUrl || item.url),
    });
    rightActs.append(saveDock, dlDock);
    actBar.append(leftActs, rightActs);

    // Inline comment form that posts via Instagram's own <textarea> (never jumps away)
    const form = document.createElement('form');
    form.className = 'gv-comment-form';
    const commentInput = document.createElement('input');
    commentInput.type = 'text';
    commentInput.className = 'gv-comment-input';
    commentInput.placeholder = 'Viết bình luận…';
    commentInput.setAttribute('aria-label', 'Viết bình luận');
    const sendBtn = button({ label: 'Đăng', cls: 'gv-comment-send', title: 'Gửi bình luận', onclick: () => form.requestSubmit() });
    form.append(commentInput, sendBtn);
    form.onsubmit = (e) => {
      e.preventDefault();
      const val = commentInput.value.trim();
      if (!val) return;
      if (submitInlineComment(item, val)) {
        commentInput.value = '';
        toast('Đã gửi bình luận');
      } else {
        toast('Bài viết đã cuộn khỏi DOM, bấm "Xem chi tiết" bên dưới');
      }
    };

    const sub = el('div', 'gv-modal-sublink');
    sub.appendChild(el('span', '', `${current + 1} / ${items.length}`));
    if (item.link) {
      sub.appendChild(button({ label: 'Xem chi tiết & bình luận', cls: 'gv-link-btn', title: 'Mở trang bài viết trong app', onclick: () => { hideViewer(); go(item.link); } }));
    }

    foot.append(actBar, form, sub);
    side.append(head, body, foot);
    card.append(mediaBox, side);
    viewer.appendChild(card);
    document.body.appendChild(viewer);
    if (focusComment) setTimeout(() => commentInput.focus(), 60);
  };

  addEventListener('keydown', (e) => {
    if (!viewer) return;
    const tag = document.activeElement?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.key !== 'Escape') return;
    const action = {
      Escape: hideViewer,
      ArrowLeft: () => showViewer(current - 1),
      ArrowRight: () => showViewer(current + 1),
    }[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  }, true);

  const findArticleFor = (item) => {
    if (item.article && item.article.isConnected) return item.article;
    if (item.code) {
      const link = [...document.querySelectorAll(`a[href*="/${item.code}/"]`)]
        .find((a) => !gridLayer?.contains(a) && !shell?.contains(a));
      const art = link?.closest('article');
      if (art) { item.article = art; return art; }
    }
    return null;
  };

  const ACTION_PATTERNS = {
    like: /\b(like|unlike)\b|thích|bỏ thích|yêu thích/i,
    comment: /\bcomment\b|bình luận|trả lời/i,
    share: /\bshare\b|chia sẻ|gửi/i,
    repost: /\brepost\b|đăng lại/i,
    save: /\b(save|saved|unsave|remove)\b|lưu|gỡ|bỏ lưu/i,
  };

  const labelOfControl = (elNode) => {
    if (!elNode) return '';
    const svg = elNode.matches('svg') ? elNode : elNode.querySelector('svg');
    const title = svg?.querySelector('title')?.textContent || '';
    const aria = [
      elNode.getAttribute?.('aria-label') || '',
      svg?.getAttribute?.('aria-label') || '',
      title,
    ].filter(Boolean).join(' ');
    return aria.trim();
  };

  const isMainActionButton = (node) => {
    if (!node || node.closest('header') || node.closest('form')) return false;
    const svg = node.querySelector('svg');
    if (!svg) return false;
    // Ignore tiny inline hearts next to individual comments (usually 12px)
    const w = parseFloat(svg.getAttribute('width') || svg.getBoundingClientRect?.().width || '24');
    return !(w > 0 && w < 18);
  };

  // Finds Instagram's post action bar row (contains Like, Comment, [Repost], Share, Save).
  const actionRowControls = (article) => {
    if (!article) return [];
    const sections = [...article.querySelectorAll('section')];
    for (const sec of sections) {
      const btns = [...sec.querySelectorAll('button, [role="button"], a[role="button"]')]
        .filter(isMainActionButton);
      if (btns.length >= 3 && btns.length <= 8) return btns;
    }
    // Fallback: locate the section containing Share/Repost and return all sibling controls in it.
    const allBtns = [...article.querySelectorAll('button, [role="button"]')]
      .filter(isMainActionButton);
    const known = allBtns.find((b) => ACTION_PATTERNS.share.test(labelOfControl(b)) || ACTION_PATTERNS.repost.test(labelOfControl(b)));
    if (known) {
      let row = known.parentElement;
      for (let i = 0; i < 6 && row && row !== article; i++) {
        const group = [...row.querySelectorAll('button, [role="button"]')].filter(isMainActionButton);
        if (group.length >= 3 && group.length <= 8) return group;
        row = row.parentElement;
      }
    }
    return [];
  };

  const findActionBtn = (article, kind) => {
    if (!article) return null;
    const controls = actionRowControls(article);
    const pat = ACTION_PATTERNS[kind];

    // Pass 1: match aria-label / SVG <title> inside the action bar row (case-insensitive, EN + VI)
    const byLabelInRow = controls.find((b) => pat.test(labelOfControl(b)));
    if (byLabelInRow) return byLabelInRow;

    // Pass 2: match anywhere inside article (excluding comment mini-icons & header)
    const allBtns = [...article.querySelectorAll('button, [role="button"]')].filter(isMainActionButton);
    const byLabel = allBtns.find((b) => pat.test(labelOfControl(b)));
    if (byLabel) return byLabel;

    // Pass 3: positional fallback inside the action bar (Like=0, Comment=1, Save=last)
    if (controls.length >= 3) {
      if (kind === 'like') return controls[0];
      if (kind === 'comment') return controls[1];
      if (kind === 'save') return controls[controls.length - 1];
    }
    return null;
  };

  const countFromBtn = (btn) => {
    if (!btn) return '';
    // Check button text, immediate siblings, parent's children, and aria-label for numeric counts.
    const pool = [
      btn.textContent,
      btn.nextElementSibling?.textContent,
      btn.parentElement?.nextElementSibling?.textContent,
      ...(btn.parentElement ? [...btn.parentElement.querySelectorAll('span, a, div')].slice(0, 6).map((n) => n.textContent) : []),
      btn.parentElement?.textContent,
      labelOfControl(btn),
    ];
    for (const raw of pool) {
      if (!raw) continue;
      const clean = raw.trim();
      const exact = clean.match(/^(\d[\d.,]*\s*(?:K|M|N|Tr)?)$/i);
      if (exact) return exact[1].trim();
      const embedded = clean.match(/(\d[\d.,]*\s*(?:K|M|N|Tr)?)\s*(?:lượt thích|likes?|bình luận|comments?|đăng lại|reposts?|chia sẻ|shares?)/i);
      if (embedded) return embedded[1].trim();
      const labelNum = clean.match(/(?:thích|like|bình luận|comment|đăng lại|repost|chia sẻ|share)\D{0,6}(\d[\d.,]*\s*(?:K|M|N|Tr)?)/i);
      if (labelNum) return labelNum[1].trim();
    }
    return '';
  };

  const readPostState = (article) => {
    if (!article) return { liked: false, saved: false, hasRepost: false, likes: '', comments: '', reposts: '', shares: '' };
    const likeBtn = findActionBtn(article, 'like');
    const commentBtn = findActionBtn(article, 'comment');
    const shareBtn = findActionBtn(article, 'share');
    const repostBtn = [...article.querySelectorAll('button, [role="button"]')]
      .filter(isMainActionButton)
      .find((b) => ACTION_PATTERNS.repost.test(labelOfControl(b)));
    const saveBtn = findActionBtn(article, 'save');

    const likeLbl = labelOfControl(likeBtn);
    const saveLbl = labelOfControl(saveBtn);
    const liked = /\bunlike\b|bỏ thích/i.test(likeLbl)
      || Boolean(likeBtn?.querySelector('svg[fill="#ff3040"], svg[fill="rgb(255, 48, 64)"]'));
    const saved = /\b(remove|unsave|saved)\b|gỡ|bỏ lưu/i.test(saveLbl);
    const hasRepost = Boolean(repostBtn);

    const likes = countFromBtn(likeBtn)
      || article.querySelector('a[href*="/liked_by/"] span')?.textContent?.match(/\d[\d.,]*\s*(?:K|M|N|Tr)?/i)?.[0] || '';
    const comments = countFromBtn(commentBtn)
      || [...article.querySelectorAll('a[href*="/comments/"]')]
        .map((a) => a.textContent.match(/\d[\d.,]*/)?.[0]).find(Boolean) || '';
    const reposts = countFromBtn(repostBtn);
    const shares = countFromBtn(shareBtn);
    return {
      liked, saved, hasRepost,
      likes: likes.trim(), comments: comments.trim(),
      reposts: reposts.trim(), shares: shares.trim(),
    };
  };

  const readComments = (article, postAuthor, postCaption) => {
    if (!article) return [];
    const out = [];
    const seenTexts = new Set();
    for (const ul of article.querySelectorAll('ul li')) {
      const userLink = [...ul.querySelectorAll('a[href]')].find((a) => userFrom(a) && !RESERVED.includes(userFrom(a).toLowerCase()));
      const author = userFrom(userLink);
      const span = [...ul.querySelectorAll('span[dir="auto"], span')]
        .map((s) => s.textContent.trim())
        .filter((t) => t.length > 0 && t !== author && !/^\d+\s*(?:giờ|phút|ngày|tuần|giây|[hmwd])$/i.test(t) && !/^(Trả lời|Reply|Xem bản dịch)$/i.test(t))
        .sort((a, b) => b.length - a.length)[0];
      if (!span || span === postCaption || (postAuthor === author && postCaption && postCaption.startsWith(span.slice(0, 20)))) continue;
      const key = `${author}:${span}`;
      if (seenTexts.has(key)) continue;
      seenTexts.add(key);
      const time = ul.querySelector('time')?.textContent?.trim() || '';
      out.push({ author, text: span, time });
      if (out.length >= 12) break;
    }
    return out;
  };

  const copyPostLink = (link) => {
    if (!link) return toast('Không tìm thấy liên kết bài viết');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(
        () => toast('Đã sao chép liên kết bài viết'),
        () => toast('Không sao chép được liên kết'),
      );
    } else {
      toast('Đã lấy liên kết bài viết');
    }
  };

  const bumpCount = (raw, delta) => {
    if (!raw || !/^\d+$/.test(raw)) return raw;
    const next = Math.max(0, parseInt(raw, 10) + delta);
    return String(next);
  };

  const submitInlineComment = (item, text) => {
    const article = findArticleFor(item);
    const ta = article?.querySelector('textarea');
    if (!ta) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    if (setter) setter.call(ta, text);
    else ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    const form = ta.closest('form');
    const postBtn = form && [...form.querySelectorAll('button, [role="button"]')]
      .find((b) => /^(Post|Đăng)$/i.test(b.textContent.trim()));
    if (postBtn) {
      setTimeout(() => postBtn.click(), 80);
      return true;
    }
    if (form?.requestSubmit) {
      setTimeout(() => form.requestSubmit(), 80);
      return true;
    }
    return false;
  };

  // Keeps every action inside GridView — never jumps out to Instagram's raw web page unexpectedly.
  const triggerPostAction = (item, kind, btnNode) => {
    const idx = items.indexOf(item);
    if (kind === 'comment') {
      if (idx >= 0) showViewer(idx, true);
      return;
    }
    if (kind === 'share') {
      return copyPostLink(item.link);
    }
    const article = findArticleFor(item);
    const ctrl = findActionBtn(article, kind);
    if (!ctrl) {
      toast('Không tìm thấy nút tương tác trên bài gốc, bấm "Xem chi tiết & bình luận"');
      if (idx >= 0 && !viewer) showViewer(idx, false);
      return;
    }
    ctrl.click();
    if (kind === 'like') {
      item.liked = !item.liked;
      item.likes = bumpCount(item.likes, item.liked ? 1 : -1);
      const cls = 'gv-act-liked';
      const sync = (b) => {
        if (!b) return;
        b.classList.toggle(cls, item.liked);
        b.title = item.liked ? 'Bỏ thích' : 'Thích bài viết';
        const span = b.querySelector('span');
        if (span) span.textContent = item.likes || '';
      };
      sync(btnNode);
      sync(item.tileLikeBtn);
      scheduleSave();
      toast(item.liked ? 'Đã thích bài viết' : 'Đã bỏ thích');
    } else if (kind === 'save') {
      item.saved = !item.saved;
      const cls = 'gv-act-saved';
      const sync = (b) => {
        if (!b) return;
        b.classList.toggle(cls, item.saved);
        b.title = item.saved ? 'Bỏ lưu' : 'Lưu bài viết';
      };
      sync(btnNode);
      sync(item.tileSaveBtn);
      scheduleSave();
      toast(item.saved ? 'Đã lưu bài viết' : 'Đã bỏ lưu');
    } else if (kind === 'repost') {
      item.reposts = bumpCount(item.reposts, 1);
      toast('Đã gửi thao tác đăng lại');
    }
  };

  const addTile = (item) => {
    const { url, link, info, isCarousel, isVideo } = item;
    const index = items.push(item) - 1;
    // Clear empty state message when first real tile arrives.
    grid.querySelector('.gv-empty-state')?.remove();

    const tile = el('div', 'gv-tile');
    tile.setAttribute('role', 'article');
    const media = el('div', 'gv-media');
    const img = document.createElement('img');
    img.src = url;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = info?.author ? `Ảnh của ${info.author}` : '';
    media.appendChild(img);

    if (isCarousel || isVideo) {
      const badges = el('div', 'gv-badges');
      const b = el('span', 'gv-badge');
      b.appendChild(icon(isVideo ? 'video' : 'carousel', 12, 1.8));
      badges.appendChild(b);
      media.appendChild(badges);
    }

    media.appendChild(button({
      iconName: 'download',
      cls: 'gv-dl-btn',
      title: 'Tải ảnh/video về Downloads',
      onclick: () => download(item.videoUrl || url),
    }));

    const text = el('div', 'gv-info');
    const top = el('div', 'gv-info-top');
    if (info.author || info.time) {
      const meta = el('div', 'gv-meta');
      if (info.author) meta.appendChild(el('span', 'gv-author', info.author));
      if (info.time) meta.appendChild(el('span', 'gv-time', info.time));
      top.appendChild(meta);
    }
    if (info.caption) top.appendChild(el('p', 'gv-caption', info.caption));
    else if (!info.author && !info.time) top.appendChild(el('span', 'gv-empty-meta', 'Bấm để xem ảnh lớn'));
    text.appendChild(top);

    const actions = el('div', 'gv-actions-row');
    const leftActs = el('div', 'gv-actions-left');
    const rightActs = el('div', 'gv-actions-right');

    const likeBtn = button({
      iconName: 'notifications',
      label: item.likes || '',
      cls: `gv-act ${item.liked ? 'gv-act-liked' : ''}`.trim(),
      title: item.liked ? 'Bỏ thích' : 'Thích bài viết',
      onclick: () => triggerPostAction(item, 'like', likeBtn),
    });
    const commentBtn = button({
      iconName: 'messages',
      label: item.comments || '',
      cls: 'gv-act',
      title: 'Bình luận (mở trong app)',
      onclick: () => triggerPostAction(item, 'comment', commentBtn),
    });
    const shareBtn = button({
      iconName: 'share',
      label: item.shares || '',
      cls: 'gv-act',
      title: 'Chia sẻ / sao chép liên kết',
      onclick: () => triggerPostAction(item, 'share', shareBtn),
    });
    leftActs.append(likeBtn, commentBtn, shareBtn);
    if (item.hasRepost) {
      const repostBtn = button({
        iconName: 'repost',
        label: item.reposts || '',
        cls: 'gv-act',
        title: 'Đăng lại',
        onclick: () => triggerPostAction(item, 'repost', repostBtn),
      });
      leftActs.appendChild(repostBtn);
    }

    const saveBtn = button({
      iconName: 'saved',
      cls: `gv-act ${item.saved ? 'gv-act-saved' : ''}`.trim(),
      title: item.saved ? 'Bỏ lưu' : 'Lưu bài viết',
      onclick: () => triggerPostAction(item, 'save', saveBtn),
    });
    const dlActBtn = button({
      iconName: 'download',
      cls: 'gv-act',
      title: 'Tải về Downloads',
      onclick: () => download(item.videoUrl || url),
    });
    rightActs.append(saveBtn, dlActBtn);
    item.tileLikeBtn = likeBtn;
    item.tileSaveBtn = saveBtn;

    actions.append(leftActs, rightActs);
    text.appendChild(actions);

    tile.onclick = () => showViewer(index);
    tile.append(media, text);
    grid.appendChild(tile);
    updateCount();
  };

  const shortcodeFrom = (href) => href?.match(/\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/)?.[1] || null;
  const canonicalMediaKey = (url) => {
    const path = url.split('?')[0];
    const file = path.split('/').pop();
    return file && file.length > 10 ? file : path;
  };

  const details = (article) => {
    if (!article) return {};
    const author = [...article.querySelectorAll('header a[href], a[href]')]
      .map(userFrom)
      .find((name) => name && !RESERVED.includes(name.toLowerCase()));
    const caption = article.querySelector('h1')?.textContent?.trim()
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

  const extractUsername = (text) => {
    if (!text) return null;
    const clean = text.trim();
    const enAlt = clean.match(/^([\w.]{2,30})['’]s\s+(?:profile|story)/i)?.[1];
    if (enAlt && !RESERVED.includes(enAlt.toLowerCase())) return enAlt;
    const viAlt = clean.match(/(?:của|Tin của)\s+([\w.]{2,30})(?![\p{L}\p{N}_])/iu)?.[1];
    if (viAlt && !RESERVED.includes(viAlt.toLowerCase()) && !/^(bạn|người|chưa|mình|tôi)$/i.test(viAlt)) return viAlt;
    const enAria = clean.match(/Story by\s+([\w.]{2,30})(?![\p{L}\p{N}_])/iu)?.[1];
    if (enAria && !RESERVED.includes(enAria.toLowerCase())) return enAria;
    if (/^[\w.]{2,30}$/.test(clean) && !RESERVED.includes(clean.toLowerCase())) return clean;
    return null;
  };

  const storyList = () => {
    const found = new Map();
    if (location.pathname !== '/') return found;
    const candidates = document.querySelectorAll(
      'main [role="button"], main button, main [role="menuitem"], main ul li a[href*="/stories/"], [role="menu"] [role="button"]'
    );
    for (const node of candidates) {
      if (node.closest('article') || gridLayer?.contains(node) || shell?.contains(node)) continue;
      const img = node.querySelector('img');
      const src = sourceOf(img);
      if (!src) continue;
      const aria = node.getAttribute('aria-label') || '';
      const li = node.closest('li');
      const hasRing = Boolean(
        node.querySelector('canvas')
        || node.parentElement?.querySelector('canvas')
        || li?.querySelector('canvas')
      ) || /story|tin của/i.test(aria) || /\/stories\//.test(node.getAttribute('href') || '');
      if (!hasRing) continue;
      const name = [
        extractUsername(aria),
        extractUsername(img.alt),
        extractUsername(node.getAttribute('href')?.match(/\/stories\/([\w.]+)\//)?.[1]),
        ...[...node.querySelectorAll('span,div')].map((c) => c.childNodes.length === 1 ? extractUsername(c.textContent) : null),
        extractUsername(li?.textContent),
        extractUsername(node.textContent),
      ].find(Boolean);
      if (name && !found.has(name)) found.set(name, src);
    }
    return found;
  };

  const collectStories = () => {
    if (!tray) return;
    if (location.pathname !== '/') {
      tray.replaceChildren();
      stories.clear();
      return;
    }
    for (const [name, url] of storyList()) {
      if (stories.has(name)) continue;
      stories.set(name, url);
      const node = el('button', 'gv-story');
      node.type = 'button';
      node.title = `Story của ${name}`;
      node.setAttribute('aria-label', `Story của ${name}`);
      node.onclick = () => go(`/stories/${encodeURIComponent(name)}/`);
      const ring = el('span', 'gv-story-ring');
      const img = document.createElement('img');
      img.src = url;
      img.alt = name;
      ring.appendChild(img);
      node.append(ring, el('span', '', name));
      tray.appendChild(node);
    }
  };

  const myName = () => {
    const outside = (node) => !gridLayer?.contains(node) && !shell?.contains(node) && !node.closest('article');
    const links = [...document.querySelectorAll('a[href]')].filter((a) => {
      if (!outside(a)) return false;
      const u = userFrom(a);
      return u && !RESERVED.includes(u.toLowerCase()) && a.querySelector('img');
    });
    // Priority 1: explicit "Profile" / "Trang cá nhân" link label or aria-label.
    let found = links.find((a) => {
      const txt = a.textContent.trim();
      const aria = (a.getAttribute('aria-label') || '').trim();
      return /^(Profile|Trang cá nhân)$/i.test(txt) || /^(Profile|Trang cá nhân)$/i.test(aria);
    });
    // Priority 2: avatar link inside Instagram's navigation rail (outside <main>), when sidebar is collapsed.
    if (!found) {
      found = links.find((a) => !a.closest('main') && (a.closest('nav') || a.closest('[role="navigation"]') || a.closest('header')));
    }
    let name = userFrom(found);
    try {
      if (name) localStorage.setItem('gridview-me', name);
      else name = localStorage.getItem('gridview-me');
    } catch {}
    return name;
  };

  const reportAccountName = (name) => {
    if (!name || name === reportedUser || !/^[\w.]{1,30}$/.test(name)) return;
    reportedUser = name;
    try {
      if (/(^|\.)instagram\.com$/.test(location.hostname)) {
        location.href = 'gridview-user://set?u=' + encodeURIComponent(name);
      }
    } catch {}
  };

  const cacheKey = () => `gridview-cache:${location.pathname}`;

  const saveSnapshot = () => {
    if (shellMode !== 'grid' || !gridLayer) return;
    try {
      const payload = {
        scrollTop: gridLayer.scrollTop,
        stories: [...stories.entries()].slice(0, 30),
        items: items.slice(0, MAX_CACHE_ITEMS).map((i) => ({
          url: i.url, link: i.link, code: i.code, info: i.info,
          isVideo: i.isVideo, videoUrl: i.videoUrl, isCarousel: i.isCarousel,
          liked: i.liked, saved: i.saved, hasRepost: i.hasRepost,
          likes: i.likes, comments: i.comments, reposts: i.reposts, shares: i.shares,
        })),
      };
      sessionStorage.setItem(cacheKey(), JSON.stringify(payload));
    } catch {}
  };

  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveSnapshot, 220);
  };

  const restoreSnapshot = () => {
    try {
      const raw = sessionStorage.getItem(cacheKey());
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.items) || !data.items.length) return false;
      if (tray && Array.isArray(data.stories) && location.pathname === '/') {
        for (const [name, url] of data.stories) {
          if (stories.has(name) || !url) continue;
          stories.set(name, url);
          const node = el('button', 'gv-story');
          node.type = 'button';
          node.title = `Story của ${name}`;
          node.setAttribute('aria-label', `Story của ${name}`);
          node.onclick = () => { saveSnapshot(); go(`/stories/${encodeURIComponent(name)}/`); };
          const ring = el('span', 'gv-story-ring');
          const img = document.createElement('img');
          img.src = url;
          img.alt = name;
          ring.appendChild(img);
          node.append(ring, el('span', '', name));
          tray.appendChild(node);
        }
      }
      for (const entry of data.items) {
        if (!entry?.url) continue;
        const key = canonicalMediaKey(entry.url);
        if (seen.has(key)) continue;
        if (entry.code && seenPosts.has(entry.code)) continue;
        seen.set(key, true);
        if (entry.code) seenPosts.add(entry.code);
        addTile({ ...entry, article: null });
      }
      if (gridLayer && typeof data.scrollTop === 'number' && data.scrollTop > 0) {
        requestAnimationFrame(() => { if (gridLayer) gridLayer.scrollTop = data.scrollTop; });
      }
      return items.length > 0;
    } catch { return false; }
  };

  const syncPauseBtn = () => {
    if (!pauseBtn) return;
    pauseBtn.replaceChildren(icon(paused ? 'play' : 'pause', 16));
    pauseBtn.classList.toggle('gv-btn-paused', paused);
    const label = paused ? 'Đang tạm dừng làm mới (bấm để tiếp tục)' : 'Tạm dừng làm mới bảng tin';
    pauseBtn.title = label;
    pauseBtn.setAttribute('aria-label', label);
    pauseBtn.setAttribute('aria-pressed', String(paused));
  };

  const togglePause = () => {
    paused = !paused;
    try { sessionStorage.setItem('gridview-paused', paused ? '1' : ''); } catch {}
    syncPauseBtn();
    setMoreLabel(false);
    toast(paused ? 'Đã tạm dừng làm mới để giữ nguyên các bài đang xem' : 'Đã tiếp tục tự động cập nhật bảng tin');
    if (!paused) collect();
  };

  const openMessages = () => {
    // Open compact right-side DM companion window in Tauri (keeps Home grid intact!),
    // falling back to in-app navigation when running in a normal browser preview.
    if (/(^|\.)instagram\.com$/.test(location.hostname)) {
      try {
        location.href = 'gridview-dm://open';
        return;
      } catch {}
    }
    go('/direct/inbox/');
  };

  const closeSearchPop = () => {
    searchPop?.remove();
    searchPop = null;
  };

  const openSearchPop = () => {
    if (searchPop) { closeSearchPop(); return; }
    ensureShell();
    let tab = 'all';
    searchPop = el('div', dark ? 'gv-vars gv-search-pop' : 'gv-vars gv-light gv-search-pop');
    const form = document.createElement('form');
    form.className = 'gv-search-form';
    form.style.maxWidth = 'none';
    const box = el('div', 'gv-search-box');
    box.appendChild(icon('explore', 15));
    const input = document.createElement('input');
    input.className = 'gv-search-input';
    input.type = 'search';
    input.placeholder = 'Tìm tài khoản, #hashtag hoặc địa điểm';
    input.setAttribute('aria-label', 'Tìm kiếm Instagram');
    box.appendChild(input);
    form.append(box, button({ label: 'Tìm', cls: 'gv-comment-send', title: 'Mở kết quả tìm kiếm', onclick: () => form.requestSubmit() }));

    const tabs = el('div', 'gv-search-tabs');
    const tabBtns = [];
    const TAB_DEF = [
      ['all', 'Tất cả', 'Nhập @ten, #tag hoặc từ khoá'],
      ['people', 'Người', 'Đi thẳng tới trang cá nhân @username'],
      ['tags', 'Hashtag', 'Mở lưới bài viết theo #hashtag'],
      ['places', 'Địa điểm', 'Mở danh sách địa điểm trên Instagram'],
    ];
    const hintText = el('span', '', TAB_DEF[0][2]);
    const selectTab = (id) => {
      tab = id;
      const def = TAB_DEF.find((t) => t[0] === id);
      hintText.textContent = def?.[2] || '';
      for (const [tid, btn] of tabBtns) btn.classList.toggle('gv-stab-on', tid === id);
      if (id === 'places' && !input.value.trim()) {
        closeSearchPop();
        go('/explore/locations/');
      } else {
        input.focus();
      }
    };
    for (const [id, label] of TAB_DEF) {
      const b = button({ label, cls: `gv-stab ${id === tab ? 'gv-stab-on' : ''}`, title: label, onclick: () => selectTab(id) });
      tabBtns.push([id, b]);
      tabs.appendChild(b);
    }

    const hint = el('div', 'gv-search-hint');
    hint.append(
      hintText,
      button({ label: 'Khám phá', cls: 'gv-link-btn', title: 'Mở trang Khám phá dạng lưới', onclick: () => { closeSearchPop(); rememberGrid(true); go('/explore/'); } }),
    );

    form.onsubmit = (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw) { closeSearchPop(); rememberGrid(true); go('/explore/'); return; }
      closeSearchPop();
      rememberGrid(true);
      if (tab === 'tags' || raw.startsWith('#')) {
        go(`/explore/tags/${encodeURIComponent(raw.replace(/^#/, '').trim())}/`);
      } else if (tab === 'places') {
        go('/explore/locations/');
      } else {
        go(`/${encodeURIComponent(raw.replace(/^@/, '').trim())}/`);
      }
    };

    searchPop.append(form, tabs, hint);
    document.body.appendChild(searchPop);
    input.focus();

    const onOutside = (e) => {
      if (!searchPop) { removeEventListener('mousedown', onOutside); return; }
      if (!searchPop.contains(e.target) && !navEl?.contains(e.target)) {
        closeSearchPop();
        removeEventListener('mousedown', onOutside);
      }
    };
    setTimeout(() => addEventListener('mousedown', onOutside), 0);
  };

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchPop) {
      e.preventDefault();
      closeSearchPop();
    }
  });

  const go = (path) => {
    if (!path) return;
    closeSearchPop();
    saveSnapshot();
    location.assign(path);
  };

  const goMine = (suffix) => {
    const name = myName();
    if (name) {
      rememberGrid(true);
      return go(`/${name}/${suffix}`);
    }
    setShellMode('page');
    toast('Chưa nhận ra tài khoản, hãy bấm Trang cá nhân trên thanh Instagram bên dưới');
  };

  const findCreateControl = () => {
    const iconSvg = document.querySelector(
      'svg[aria-label="New post"], svg[aria-label="Bài viết mới"], svg[aria-label="Create"], svg[aria-label="Tạo"]'
    );
    return iconSvg?.closest('a, button, [role="button"], [role="link"]') || null;
  };

  const createPost = () => {
    const control = findCreateControl();
    setShellMode('page');
    if (!control) return toast('Không tìm thấy nút Tạo, hãy bấm trên menu Instagram bên dưới');
    setTimeout(() => control.dispatchEvent(new MouseEvent('click', { bubbles: true })), 80);
  };

  const isProfileAvatar = (img) => {
    if (img.closest('header') && img.closest('article')) return true;
    return /profile picture|Ảnh đại diện/i.test(img.alt || '');
  };

  const postImages = () => [
    ...document.querySelectorAll('article img, main a[href*="/p/"] img, main a[href*="/reel/"] img'),
  ].filter((img) => {
    if (gridLayer?.contains(img) || shell?.contains(img)) return false;
    if (!sourceOf(img) || img.naturalWidth < 300) return false;
    if (img.closest('[aria-hidden="true"]') || isProfileAvatar(img)) return false;
    const r = img.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.width < 120 || r.height < 120)) return false;
    return true;
  });

  const setMoreLabel = (busy) => {
    loadingMore = busy;
    if (!moreBtn) return;
    const span = moreBtn.querySelector('span');
    const text = paused ? 'Đang tạm dừng làm mới' : (busy ? 'Đang tải thêm…' : 'Tải thêm ảnh');
    if (span) span.textContent = text;
    else moreBtn.textContent = text;
    moreBtn.setAttribute('aria-busy', String(busy));
  };

  const scrollFeed = (nudge) => {
    const scroller = document.scrollingElement || document.documentElement;
    const maxTop = Math.max(0, scroller.scrollHeight - innerHeight);
    if (nudge && scroller.scrollTop >= maxTop - 80 && maxTop > 200) {
      window.scrollTo(0, Math.max(0, maxTop - 280));
      setTimeout(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        window.dispatchEvent(new Event('scroll'));
      }, 90);
    } else {
      window.scrollTo(0, Math.min(scroller.scrollHeight, scroller.scrollTop + innerHeight * 0.9));
      window.dispatchEvent(new Event('scroll'));
    }
    const igMain = [...document.querySelectorAll('main')].find((m) => !gridLayer?.contains(m));
    if (igMain && igMain.scrollHeight > igMain.clientHeight + 40) {
      igMain.scrollTop = igMain.scrollHeight;
    }
  };

  const loadMore = (manual = false) => {
    if (shellMode !== 'grid' || !gridLayer) return;
    if (paused && !manual) return;
    const now = Date.now();
    const waitMs = stallCount > 0 ? 1200 : 850;
    if (manual) stallCount = 0;
    else if (now - lastLoadAt < waitMs || stallCount >= MAX_AUTO_STALLS) return;

    if (!manual && lastLoadAt > 0 && items.length === lastCountAtLoad) stallCount += 1;
    else stallCount = 0;

    lastLoadAt = now;
    lastCountAtLoad = items.length;
    setMoreLabel(true);
    scrollFeed(stallCount > 0);
  };

  const needsMoreContent = () => {
    if (!gridLayer || shellMode !== 'grid') return false;
    // Fill just past 1 viewport so top cards stay mounted in Instagram's DOM for instant in-place Like/Save.
    const underfilled = gridLayer.scrollHeight <= gridLayer.clientHeight + 80;
    const nearBottom = gridLayer.scrollTop + gridLayer.clientHeight >= gridLayer.scrollHeight - 420;
    return underfilled || nearBottom;
  };

  const maybeAutoLoad = () => {
    if (shellMode !== 'grid' || !gridLayer) return;
    if (needsMoreContent()) loadMore(false);
    else if (loadingMore && Date.now() - lastLoadAt > 500) setMoreLabel(false);
  };

  const renderContextBar = () => {
    if (!contextBar) return;
    contextBar.replaceChildren();
    const p = location.pathname;
    const prof = profilePathMatch(p);

    if (p.startsWith('/explore')) {
      const box = el('div', 'gv-context');
      const form = document.createElement('form');
      form.className = 'gv-search-form';
      const searchBox = el('div', 'gv-search-box');
      searchBox.appendChild(icon('explore', 15));
      const input = document.createElement('input');
      input.className = 'gv-search-input';
      input.type = 'search';
      input.placeholder = 'Tìm tài khoản (@ten) hoặc #hashtag';
      input.setAttribute('aria-label', 'Tìm tài khoản hoặc hashtag');
      const tagMatch = p.match(/^\/explore\/tags\/([^/]+)/);
      if (tagMatch) input.value = '#' + decodeURIComponent(tagMatch[1]);
      searchBox.appendChild(input);
      form.appendChild(searchBox);
      form.appendChild(button({ label: 'Đi tới', cls: 'gv-btn-soft', title: 'Mở trang tìm kiếm', onclick: () => form.requestSubmit() }));
      form.onsubmit = (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        if (q.startsWith('#')) go(`/explore/tags/${encodeURIComponent(q.slice(1).trim())}/`);
        else go(`/${encodeURIComponent(q.replace(/^@/, ''))}/`);
      };
      box.appendChild(form);
      if (tagMatch) box.appendChild(el('span', 'gv-time', `Đang xem #${decodeURIComponent(tagMatch[1])}`));
      contextBar.appendChild(box);
      return;
    }

    if (prof) {
      const box = el('div', 'gv-context');
      const head = el('div', 'gv-profile-head');
      const igAvatar = [...document.querySelectorAll('main header img')].find((i) => !gridLayer?.contains(i) && sourceOf(i));
      if (igAvatar) {
        const av = document.createElement('img');
        av.className = 'gv-profile-avatar';
        av.src = sourceOf(igAvatar);
        av.alt = prof.user;
        head.appendChild(av);
      }
      head.appendChild(el('span', 'gv-profile-name', `@${prof.user}`));
      box.appendChild(head);

      const tabs = el('div', 'gv-tabs');
      const me = myName();
      const tabDef = [
        ['posts', 'Bài viết', `/${prof.user}/`],
        ['reels', 'Reels', `/${prof.user}/reels/`],
        ['tagged', 'Gắn thẻ', `/${prof.user}/tagged/`],
      ];
      if (me && me.toLowerCase() === prof.user.toLowerCase()) {
        tabDef.splice(2, 0, ['saved', 'Đã lưu', `/${prof.user}/saved/`]);
      }
      for (const [id, label, href] of tabDef) {
        tabs.appendChild(button({
          label,
          cls: `gv-tab ${prof.tab === id ? 'gv-tab-active' : ''}`,
          title: label,
          onclick: () => go(href),
        }));
      }
      box.appendChild(tabs);
      contextBar.appendChild(box);
    }
  };

  const resetGridData = () => {
    seen.clear();
    seenPosts.clear();
    stories.clear();
    items.length = 0;
    stallCount = 0;
    lastLoadAt = 0;
    lastCountAtLoad = 0;
    loadingMore = false;
    if (grid) {
      grid.replaceChildren();
      const empty = el('div', 'gv-empty-state');
      empty.append(el('strong', '', 'Đang tải ảnh từ Instagram…'), el('span', '', 'Lưới sẽ tự động điền đầy khung màn hình'));
      grid.appendChild(empty);
    }
    if (tray) tray.replaceChildren();
    updateCount();
  };

  // Silently reconnects restored cached items back to live Instagram <article> nodes when present.
  const relinkArticles = () => {
    for (const item of items) {
      if (item.article?.isConnected) continue;
      if (!item.code) continue;
      const art = findArticleFor(item);
      if (!art) continue;
      const st = readPostState(art);
      if (!item.likes && st.likes) item.likes = st.likes;
      if (!item.comments && st.comments) item.comments = st.comments;
      if (!item.reposts && st.reposts) item.reposts = st.reposts;
      if (!item.shares && st.shares) item.shares = st.shares;
      item.hasRepost = item.hasRepost || st.hasRepost;
    }
  };

  const collect = () => {
    if (shellMode !== 'grid' || !gridLayer) return;
    if (paused && items.length > 0) {
      relinkArticles();
      return;
    }
    const before = items.length;
    collectStories();
    for (const img of postImages()) {
      const url = sourceOf(img);
      const key = canonicalMediaKey(url);
      if (seen.has(key)) continue;

      const article = img.closest('article');
      const anchor = img.closest('a[href*="/p/"], a[href*="/reel/"]')
        || article?.querySelector('a[href*="/p/"], a[href*="/reel/"]');
      const link = anchor?.href;
      const code = shortcodeFrom(link);
      if (code && seenPosts.has(code)) continue;

      seen.set(key, true);
      if (code) seenPosts.add(code);

      const videoEl = article?.querySelector('video') || anchor?.querySelector('video');
      const videoUrl = sourceOf(videoEl);
      const isVideo = Boolean(videoEl) || /\/reel\//.test(link || '');
      const isCarousel = Boolean(
        article?.querySelector('[aria-label*="Next"], [aria-label*="Tiếp"], [aria-label*="Carousel"], svg[aria-label*="Carousel"]')
      );

      const state = readPostState(article);
      addTile({
        url, link, code, article, info: details(article),
        isVideo, videoUrl, isCarousel,
        ...state,
      });
    }
    if (items.length > before) {
      stallCount = 0;
      lastCountAtLoad = items.length;
      scheduleSave();
      if (!needsMoreContent()) setMoreLabel(false);
    } else if (loadingMore && stallCount >= MAX_AUTO_STALLS) {
      setMoreLabel(false);
    }
    maybeAutoLoad();
  };

  const layout = () => {
    if (!grid || !gridLayer) return;
    grid.className = `gv-grid gv-${mode}`;
    grid.style.gridTemplateColumns = mode === 'horizontal' ? '1fr' : `repeat(auto-fill,minmax(${size}px,1fr))`;
    const main = gridLayer.querySelector('.gv-main');
    if (main) main.classList.toggle('gv-main-square', mode === 'square');
    if (shell) {
      for (const node of shell.querySelectorAll('[data-layout]')) {
        node.classList.toggle('gv-on', node.dataset.layout === mode);
        node.setAttribute('aria-pressed', String(node.dataset.layout === mode));
      }
    }
    maybeAutoLoad();
  };

  const setLayout = (id) => {
    mode = id;
    try { localStorage.setItem('gridview-layout', id); } catch {}
    layout();
  };

  const resize = (delta) => {
    size = Math.min(520, Math.max(140, size + delta));
    layout();
  };

  const syncThemeIcon = (btn) => {
    btn.replaceChildren(icon(dark ? 'sun' : 'moon', 16));
    const label = dark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối';
    btn.title = label;
    btn.setAttribute('aria-label', label);
  };

  const toggleTheme = (btn) => {
    dark = !dark;
    shell?.classList.toggle('gv-light', !dark);
    gridLayer?.classList.toggle('gv-light', !dark);
    if (btn) syncThemeIcon(btn);
    try { localStorage.setItem('gridview-theme', dark ? 'dark' : 'light'); } catch {}
  };

  const syncActiveNav = () => {
    if (!navEl) return;
    const p = location.pathname;
    const prof = profilePathMatch(p);
    const me = myName();
    const isMySaved = Boolean(prof && prof.tab === 'saved');
    const isMyProfile = Boolean(prof && prof.tab !== 'saved' && me && prof.user.toLowerCase() === me.toLowerCase());
    const matches = {
      home: p === '/',
      explore: p === '/explore/' || p === '/explore' || p.startsWith('/explore/tags'),
      reels: p.startsWith('/reels'),
      messages: p.startsWith('/direct'),
      notifications: p.startsWith('/notifications'),
      saved: isMySaved,
      places: p.startsWith('/explore/locations'),
      profile: isMyProfile,
    };
    for (const node of navEl.querySelectorAll('[data-nav]')) {
      node.classList.toggle('gv-nav-active', Boolean(matches[node.dataset.nav]));
      if (node.dataset.nav === 'profile') {
        const label = me ? `Trang cá nhân (@${me})` : 'Trang cá nhân';
        node.title = label;
        node.setAttribute('aria-label', label);
      }
    }
    reportAccountName(me);
  };

  const syncToggleBtn = () => {
    if (!toggleBtn) return;
    const inGrid = shellMode === 'grid';
    toggleBtn.replaceChildren(icon(inGrid ? 'close' : 'grid', 16));
    const title = inGrid ? 'Xem trang Instagram gốc (Cmd+G)' : 'Quay lại dạng lưới (Cmd+G)';
    toggleBtn.title = title;
    toggleBtn.setAttribute('aria-label', title);
  };

  const ensureGridLayer = () => {
    if (gridLayer) return;
    gridLayer = el('div', dark ? 'gv-vars gv-layer' : 'gv-vars gv-light gv-layer');
    const contextWrap = el('div', 'gv-context-wrap');
    contextBar = contextWrap;

    const storiesWrap = el('div', 'gv-stories-wrap');
    tray = el('div', 'gv-stories');
    storiesWrap.appendChild(tray);

    const main = el('div', 'gv-main');
    grid = el('div', 'gv-grid');
    moreBtn = button({ label: 'Tải thêm ảnh', cls: 'gv-more', title: 'Cuộn để tải thêm bài viết', onclick: () => loadMore(true) });
    main.append(grid, moreBtn);

    gridLayer.append(contextWrap, storiesWrap, main);
    // Any intentional user scroll or downward wheel near bottom resets stall lockout and loads more automatically.
    gridLayer.onscroll = () => {
      scheduleSave();
      if (needsMoreContent()) {
        stallCount = 0;
        loadMore(false);
      }
    };
    gridLayer.addEventListener('wheel', (e) => {
      if (e.deltaY > 12 && needsMoreContent() && !paused) {
        stallCount = 0;
        loadMore(false);
      }
    }, { passive: true });
    document.body.appendChild(gridLayer);
  };

  const ensureShell = () => {
    if (shell) return;
    if (!styled) { addStyles(); styled = true; }

    shell = el('div', dark ? 'gv-vars gv-shell' : 'gv-vars gv-light gv-shell');
    barEl = el('div', 'gv-bar');
    barEl.setAttribute('role', 'banner');

    // Left cluster: back/reload + brand + tabular count
    const left = el('div', 'gv-group');
    const brand = el('div', 'gv-brand');
    brand.append(brandMark(), el('span', 'gv-title', 'GridView'));
    countEl = el('span', 'gv-count gv-grid-only', '0 ảnh');
    pauseBtn = button({ iconName: paused ? 'play' : 'pause', cls: 'gv-icon-btn gv-btn-soft', title: 'Tạm dừng làm mới bảng tin', onclick: togglePause });
    syncPauseBtn();
    left.append(
      button({ iconName: 'back', cls: 'gv-icon-btn gv-btn-soft', title: 'Quay lại', onclick: () => { saveSnapshot(); history.back(); } }),
      button({
        iconName: 'reload', cls: 'gv-icon-btn gv-btn-soft', title: 'Tải lại',
        onclick: () => {
          if (paused) return toast('Đang tạm dừng làm mới, bấm Tiếp tục trước khi tải lại');
          try { sessionStorage.removeItem(cacheKey()); } catch {}
          location.reload();
        },
      }),
      pauseBtn,
      brand,
      countEl,
    );

    // Center cluster: persistent navigation capsule
    navEl = el('div', 'gv-capsule');
    navEl.setAttribute('role', 'navigation');
    navEl.setAttribute('aria-label', 'Điều hướng Instagram');
    const navItem = (id, iconName, title, onclick, extraCls = '') => {
      const b = button({ iconName, title, cls: `gv-icon-btn ${extraCls}`.trim(), onclick });
      b.dataset.nav = id;
      return b;
    };
    navEl.append(
      navItem('home', 'home', 'Trang chủ', () => { closeSearchPop(); rememberGrid(true); go('/'); }),
      navItem('explore', 'explore', 'Tìm kiếm & Khám phá', openSearchPop),
      navItem('reels', 'reels', 'Reels', () => go('/reels/')),
      navItem('messages', 'messages', 'Tin nhắn (cửa sổ cạnh phải)', openMessages),
      navItem('notifications', 'notifications', 'Thông báo', () => go('/notifications/')),
      el('span', 'gv-divider'),
      navItem('saved', 'saved', 'Đã lưu', () => goMine('saved/')),
      navItem('places', 'places', 'Địa điểm', () => go('/explore/locations/')),
      navItem('profile', 'profile', 'Trang cá nhân', () => goMine('')),
      navItem('create', 'create', 'Đăng bài', createPost, 'gv-btn-create'),
    );

    // Right cluster: layout segmented control + utilities
    const right = el('div', 'gv-group');
    segWrap = el('div', 'gv-capsule gv-grid-only');
    segWrap.setAttribute('role', 'group');
    segWrap.setAttribute('aria-label', 'Bố cục hiển thị');
    for (const [id, label] of LAYOUTS) {
      const node = button({ label, cls: 'gv-seg', title: `Bố cục ${label}`, onclick: () => setLayout(id) });
      node.dataset.layout = id;
      segWrap.appendChild(node);
    }

    zoomWrap = el('div', 'gv-capsule');
    const minusBtn = button({ iconName: 'minus', cls: 'gv-icon-btn gv-grid-only', title: 'Ô nhỏ hơn (Cmd+-)', onclick: () => resize(-40) });
    const plusBtn = button({ iconName: 'plus', cls: 'gv-icon-btn gv-grid-only', title: 'Ô lớn hơn (Cmd+=)', onclick: () => resize(40) });
    const themeBtn = button({ iconName: dark ? 'sun' : 'moon', cls: 'gv-icon-btn', title: 'Sáng / tối', onclick: () => toggleTheme(themeBtn) });
    syncThemeIcon(themeBtn);
    toggleBtn = button({
      iconName: 'close', cls: 'gv-icon-btn', title: 'Xem trang Instagram gốc (Cmd+G)',
      onclick: () => {
        if (shellMode === 'grid') { rememberGrid(false); setShellMode('page'); }
        else { rememberGrid(true); setShellMode('grid'); }
      },
    });
    zoomWrap.append(minusBtn, plusBtn, themeBtn, toggleBtn);
    right.append(segWrap, zoomWrap);

    barEl.append(left, navEl, right);
    shell.appendChild(barEl);
    document.body.appendChild(shell);
  };

  const pageLooksLight = () => {
    try {
      const bg = getComputedStyle(document.body).backgroundColor || '';
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return false;
      const lum = 0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3];
      return lum > 170;
    } catch { return false; }
  };

  const clearIgChromeHide = () => {
    for (const node of document.querySelectorAll('.gv-ig-hide')) {
      node.classList.remove('gv-ig-hide');
    }
  };

  // Safely hides Instagram's redundant left sidebar & floating DM pill on /p/<code>/ without touching .gv-shell.
  const hideIgChromeOnPost = () => {
    const insideOurs = (n) => shell?.contains(n) || gridLayer?.contains(n);
    const navIcons = document.querySelectorAll(
      'svg[aria-label="Home"], svg[aria-label="Trang chủ"], svg[aria-label="Instagram"]'
    );
    for (const svg of navIcons) {
      if (insideOurs(svg)) continue;
      let cur = svg.parentElement;
      for (let i = 0; i < 12 && cur && cur !== document.body; i++) {
        const cs = getComputedStyle(cur);
        const r = cur.getBoundingClientRect();
        if (cs.position === 'fixed' && r.left <= 4 && r.width > 40 && r.width <= 360 && r.height > 300) {
          cur.classList.add('gv-ig-hide');
          break;
        }
        cur = cur.parentElement;
      }
    }
    for (const elNode of document.querySelectorAll('div[role="button"], button')) {
      if (insideOurs(elNode)) continue;
      const txt = elNode.textContent?.trim() || '';
      if (/^(Tin nhắn|Messages)$/i.test(txt)) {
        const r = elNode.getBoundingClientRect();
        if (r.right > innerWidth - 160 && r.bottom > innerHeight - 160 && r.width < 320) {
          elNode.classList.add('gv-ig-hide');
        }
      }
    }
  };

  const setShellMode = (nextMode) => {
    if (nextMode === 'none') {
      clearInterval(timer);
      timer = null;
      hideViewer();
      clearIgChromeHide();
      gridLayer?.remove();
      gridLayer = grid = tray = contextBar = moreBtn = null;
      shell?.remove();
      shell = barEl = navEl = countEl = toggleBtn = segWrap = zoomWrap = null;
      document.body.classList.remove('gv-page-active', 'gv-page-stories', 'gv-grid-active', 'gv-post-detail', 'gv-dark-bg');
      shellMode = 'none';
      return;
    }

    ensureShell();
    shellMode = nextMode;
    const isStory = routeKind() === 'story';
    const isPostDetail = /^\/(?:p|reel|tv)\//.test(location.pathname);
    shell.classList.toggle('gv-page-mode', nextMode === 'page');
    shell.classList.toggle('gv-story-mode', nextMode === 'page' && isStory);
    const useLightBar = nextMode === 'page' && !isStory ? pageLooksLight() : !dark;
    shell.classList.toggle('gv-light', useLightBar);
    document.body.classList.toggle('gv-grid-active', nextMode === 'grid');
    document.body.classList.toggle('gv-page-active', nextMode === 'page' && !isStory && !isPostDetail);
    document.body.classList.toggle('gv-page-stories', nextMode === 'page' && isStory);
    document.body.classList.toggle('gv-post-detail', nextMode === 'page' && isPostDetail);
    document.body.classList.toggle('gv-dark-bg', nextMode === 'page' && isPostDetail && !useLightBar);
    if (nextMode === 'page' && isPostDetail) {
      hideIgChromeOnPost();
      setTimeout(hideIgChromeOnPost, 500);
    } else {
      clearIgChromeHide();
    }
    syncActiveNav();
    syncToggleBtn();

    if (nextMode === 'grid') {
      ensureGridLayer();
      gridLayer.style.display = '';
      renderContextBar();
      resetGridData();
      const restored = restoreSnapshot();
      layout();
      if (!paused || !restored) collect();
      clearInterval(timer);
      timer = setInterval(collect, 800);
    } else {
      saveSnapshot();
      clearInterval(timer);
      timer = null;
      hideViewer();
      if (gridLayer) gridLayer.style.display = 'none';
    }
  };

  const diagnose = () => {
    const articles = [...document.querySelectorAll('article')];
    const info = articles.map(details);
    const report = [
      'GridView 0.2.0',
      `trang: ${location.pathname === '/' ? '/' : location.pathname.split('/').slice(0, 2).join('/')}`,
      `chế độ: ${shellMode}`,
      `bài viết (article): ${articles.length}`,
      `ảnh hiển thị trên lưới: ${items.length}`,
      `ảnh hợp lệ trong DOM: ${postImages().length}`,
      `có tên: ${info.filter((i) => i.author).length}`,
      `có giờ: ${info.filter((i) => i.time).length}`,
      `có chú thích: ${info.filter((i) => i.caption).length}`,
      `story nhận diện: ${storyList().size}`,
      `vòng story (canvas): ${document.querySelectorAll('main canvas').length}`,
      `tài khoản: ${myName() ? 'có' : 'không'}`,
      `nút tạo: ${findCreateControl() ? 'có' : 'không'}`,
      `nút thích DOM: ${items.filter((i) => findActionBtn(findArticleFor(i), 'like')).length}/${items.length}`,
      `nút lưu DOM: ${items.filter((i) => findActionBtn(findArticleFor(i), 'save')).length}/${items.length}`,
      `ô bình luận DOM: ${items.filter((i) => findArticleFor(i)?.querySelector('textarea')).length}/${items.length}`,
      `nhãn nút bài đầu: ${actionRowControls(articles[0]).map((b) => labelOfControl(b) || '?').join(' | ') || 'không có'}`,
      `cuộn lưới: ${gridLayer ? `${gridLayer.scrollHeight}/${gridLayer.clientHeight}` : 'n/a'}`,
    ].join('\n');
    const box = el('div', 'gv-modal');
    box.appendChild(el('pre', '', report));
    const actions = el('div', 'gv-modal-actions');
    const copy = el('button', 'gv-modal-primary', 'Sao chép');
    copy.onclick = () => navigator.clipboard.writeText(report).then(
      () => toast('Đã sao chép báo cáo'),
      () => toast('Hãy bôi đen rồi bấm Cmd+C')
    );
    const done = el('button', '', 'Đóng');
    done.onclick = () => box.remove();
    actions.append(copy, done);
    box.appendChild(actions);
    document.body.appendChild(box);
  };

  const syncShell = () => {
    if (isAuthPage()) {
      if (shellMode !== 'none') setShellMode('none');
      return;
    }
    const p = location.pathname;
    const pathChanged = p !== lastPath;
    if (pathChanged) lastPath = p;

    const kind = routeKind(p);
    const wantGrid = kind === 'grid' && !gridOffForRoute();

    if (shellMode === 'none') {
      // Mount persistent toolbar immediately; open GridView automatically once posts appear or on any app route.
      if (wantGrid && postImages().length > 0) setShellMode('grid');
      else setShellMode('page');
      return;
    }

    reportAccountName(myName());

    if (pathChanged) {
      syncActiveNav();
      if (wantGrid) setShellMode('grid');
      else setShellMode('page');
      return;
    }

    // Upgrade from initial 'page' shell to 'grid' once Instagram finishes rendering feed photos.
    const minPosts = p === '/' ? 3 : 1;
    if (shellMode === 'page' && wantGrid && postImages().length >= minPosts) {
      setShellMode('grid');
    }
  };

  setInterval(syncShell, 450);
  addEventListener('popstate', syncShell);
  addEventListener('pagehide', saveSnapshot);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncShell);
  else syncShell();

  window.__gridview = {
    layout: setLayout,
    diagnose,
    toast,
    save,
    toggle: () => {
      if (shellMode === 'grid') { rememberGrid(false); setShellMode('page'); }
      else { rememberGrid(true); setShellMode('grid'); }
    },
    resize,
  };
})();
