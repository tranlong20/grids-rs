(() => {
  if (window !== window.top || !/(^|\.)instagram\.com$/.test(location.hostname)) return;

  const seen = new Map();
  const seenPosts = new Set();
  const stories = new Map();
  const items = [];

  let overlay = null;
  let grid = null;
  let timer = null;
  let viewer = null;
  let tray = null;
  let countEl = null;
  let styled = false;
  let lastPath = location.pathname;
  let size = 260;
  let current = 0;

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

  // Design tokens: neutral slate-graphite surfaces + complementary teal / coral-amber accents + Liquid Glass chrome.
  const CSS = `
  .gv{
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
    --gv-glass:rgba(19,22,28,.64);
    --gv-glass-strong:rgba(19,22,28,.82);
    --gv-chip:rgba(255,255,255,.06);
    --gv-chip-hover:rgba(255,255,255,.12);
    --gv-rim:rgba(255,255,255,.12);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(255,255,255,.03);
    --gv-shadow:0 12px 32px rgba(0,0,0,.44),0 2px 6px rgba(0,0,0,.28);
    --gv-card-shadow:0 2px 8px rgba(0,0,0,.22);
    --gv-viewer-bg:rgba(9,11,15,.88);
    --gv-ease:cubic-bezier(0.22,1,0.36,1);
    position:fixed;inset:0;z-index:2147483646;overflow:auto;
    background:var(--gv-bg);color:var(--gv-text);
    font:400 13px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    -webkit-font-smoothing:antialiased;
    box-sizing:border-box;
  }
  .gv.gv-light{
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
    --gv-glass:rgba(255,255,255,.68);
    --gv-glass-strong:rgba(255,255,255,.86);
    --gv-chip:rgba(17,22,34,.05);
    --gv-chip-hover:rgba(17,22,34,.10);
    --gv-rim:rgba(17,22,34,.10);
    --gv-specular:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 0 rgba(17,22,34,.04);
    --gv-shadow:0 8px 24px rgba(17,22,34,.07),0 1px 3px rgba(17,22,34,.05);
    --gv-card-shadow:0 1px 3px rgba(17,22,34,.05),0 6px 18px rgba(17,22,34,.04);
    --gv-viewer-bg:rgba(244,246,249,.88);
  }
  .gv *,.gv *::before,.gv *::after{box-sizing:border-box}

  /* Floating Liquid Glass navigation chrome */
  .gv-bar-wrap{
    position:sticky;top:0;z-index:20;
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
  .gv-group{
    display:flex;align-items:center;gap:4px;flex:none;
  }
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
  .gv-divider{
    width:1px;height:20px;flex:none;
    background:var(--gv-hairline);margin:0 4px;
  }

  /* Buttons & controls */
  .gv button{
    display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;
    font:500 13px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",sans-serif;
    color:var(--gv-text-2);
    border:1px solid transparent;border-radius:8px;
    min-width:32px;height:32px;padding:0 8px;
    background:transparent;cursor:pointer;
    transition:background-color 150ms var(--gv-ease),border-color 150ms var(--gv-ease),color 150ms var(--gv-ease),transform 120ms var(--gv-ease);
  }
  .gv button:hover{
    background:var(--gv-chip-hover);
    color:var(--gv-text);
  }
  .gv button:active{transform:scale(0.96)}
  .gv button:focus-visible{
    outline:2px solid var(--gv-accent);
    outline-offset:2px;
  }
  .gv button svg{display:block;flex:none}
  .gv-icon-btn{width:32px;padding:0}
  .gv-btn-soft{
    background:var(--gv-chip);
    border-color:var(--gv-hairline);
  }
  .gv-btn-create{
    color:var(--gv-accent-text);
  }
  .gv-btn-create:hover{
    background:var(--gv-accent-soft);
    color:var(--gv-accent-text);
  }
  .gv-bar .gv-nav-active{
    background:var(--gv-accent-soft);
    color:var(--gv-accent-text);
    border-color:color-mix(in srgb,var(--gv-accent) 28%,transparent);
  }
  .gv-bar .gv-seg{
    height:28px;padding:0 12px;border-radius:8px;
    font-size:12px;font-weight:500;color:var(--gv-muted);
    white-space:nowrap;
  }
  .gv-bar .gv-seg:hover{color:var(--gv-text);background:var(--gv-chip-hover)}
  .gv-bar .gv-on{
    background:var(--gv-accent);
    color:var(--gv-accent-ink);
    border-color:transparent;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.22);
  }
  .gv-bar .gv-on:hover{
    background:var(--gv-accent);
    color:var(--gv-accent-ink);
    opacity:.92;
  }

  /* Stories strip */
  .gv-stories-wrap{
    max-width:1600px;margin:0 auto;padding:4px 16px 12px;
  }
  .gv-stories-wrap:has(.gv-stories:empty){display:none}
  .gv-stories{
    display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;
    padding:12px 16px;border-radius:16px;
    background:var(--gv-surface);
    border:1px solid var(--gv-hairline);
  }
  .gv-stories::-webkit-scrollbar{display:none}
  .gv-stories:empty{display:none}
  .gv .gv-story{
    display:flex;flex:none;flex-direction:column;align-items:center;gap:6px;
    width:84px;height:auto;padding:4px 2px;background:none;border:0;border-radius:12px;
  }
  .gv .gv-story:hover{background:var(--gv-chip)}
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

  /* Main grid canvas */
  .gv-main{
    max-width:1600px;margin:0 auto;padding:4px 16px 32px;
  }
  .gv-main.gv-main-square{padding:0 16px 32px}
  .gv-grid{display:grid;gap:16px;align-items:start}
  .gv-square{gap:4px}
  .gv-tile{
    position:relative;overflow:hidden;border-radius:14px;
    background:var(--gv-surface);
    border:1px solid var(--gv-hairline);
    box-shadow:var(--gv-card-shadow);
    cursor:zoom-in;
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
  .gv-badges{
    position:absolute;top:8px;right:8px;display:flex;gap:4px;pointer-events:none;
  }
  .gv-badge{
    width:26px;height:26px;border-radius:8px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(12,14,18,.56);color:#f1f5f9;
    backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
    border:1px solid rgba(255,255,255,.16);
  }
  .gv .gv-dl-btn{
    position:absolute;right:8px;bottom:8px;
    width:32px;height:32px;padding:0;border-radius:10px;
    background:rgba(12,14,18,.68);color:#f1f5f9;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border:1px solid rgba(255,255,255,.20);
    opacity:0;transform:translateY(2px);
    transition:opacity 160ms var(--gv-ease),transform 160ms var(--gv-ease),background-color 140ms var(--gv-ease);
  }
  .gv .gv-media:hover .gv-dl-btn,.gv .gv-dl-btn:focus-visible{
    opacity:1;transform:translateY(0);
  }
  .gv .gv-dl-btn:hover{
    background:var(--gv-accent);color:var(--gv-accent-ink);border-color:transparent;
  }

  /* Metadata panel */
  .gv-info{
    padding:12px 14px;display:flex;flex-direction:column;gap:6px;
    overflow-wrap:anywhere;
  }
  .gv-meta{
    display:flex;align-items:center;justify-content:space-between;gap:8px;
    min-height:20px;
  }
  .gv-author{
    font-size:13px;font-weight:600;color:var(--gv-text);
    overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  }
  .gv-time{
    font-size:12px;font-weight:400;color:var(--gv-muted);
    font-variant-numeric:tabular-nums;white-space:nowrap;flex:none;
  }
  .gv-caption{
    margin:0;font-size:13px;line-height:1.5;color:var(--gv-text-2);
    display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;
  }
  .gv-square .gv-info,.gv-brief .gv-caption{display:none}
  .gv-brief .gv-info{padding:10px 12px}

  /* Horizontal editorial split layout (eliminates empty void) */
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
  .gv-horizontal .gv-card-actions{
    display:flex;align-items:center;gap:8px;padding-top:12px;
    border-top:1px solid var(--gv-hairline);
  }
  .gv-card-actions{display:none}
  .gv-empty-meta{
    font-size:12px;color:var(--gv-muted);
  }

  /* Load more button */
  .gv .gv-more{
    display:flex;margin:20px auto 8px;height:36px;padding:0 20px;border-radius:12px;
    background:var(--gv-glass);color:var(--gv-text-2);
    backdrop-filter:blur(20px) saturate(160%);
    -webkit-backdrop-filter:blur(20px) saturate(160%);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-specular);
  }
  .gv .gv-more:hover{background:var(--gv-chip-hover);color:var(--gv-text)}

  /* Lightbox viewer */
  .gv-viewer{
    position:fixed;inset:0;z-index:40;
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;
    padding:24px;
    background:var(--gv-viewer-bg);
    backdrop-filter:blur(28px) saturate(150%);
    -webkit-backdrop-filter:blur(28px) saturate(150%);
    color:var(--gv-text);
    animation:gv-fade 180ms var(--gv-ease);
  }
  .gv-viewer-head{
    display:flex;align-items:center;gap:10px;max-width:720px;
    padding:6px 14px;border-radius:12px;
    background:var(--gv-glass-strong);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-specular);
    font-size:13px;
  }
  .gv-viewer-head .gv-author{font-size:13px}
  .gv-viewer-frame{
    flex:1;min-height:0;width:100%;
    display:flex;align-items:center;justify-content:center;
  }
  .gv-viewer-frame img,.gv-viewer-frame video{
    max-width:calc(100% - 64px);max-height:100%;
    border-radius:12px;object-fit:contain;
    box-shadow:var(--gv-shadow);
    border:1px solid var(--gv-hairline);
  }
  .gv-dock{
    display:flex;align-items:center;gap:4px;
    padding:6px;border-radius:16px;
    background:var(--gv-glass-strong);
    backdrop-filter:blur(28px) saturate(180%);
    -webkit-backdrop-filter:blur(28px) saturate(180%);
    border:1px solid var(--gv-rim);
    box-shadow:var(--gv-shadow),var(--gv-specular);
  }
  .gv-dock button{
    height:34px;padding:0 12px;border-radius:10px;color:var(--gv-text);
  }
  .gv-dock .gv-primary{
    background:var(--gv-accent);color:var(--gv-accent-ink);
  }
  .gv-dock .gv-primary:hover{background:var(--gv-accent);color:var(--gv-accent-ink);opacity:.92}
  .gv-kbd{
    display:inline-flex;align-items:center;justify-content:center;
    font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
    color:var(--gv-muted);background:var(--gv-chip);
    border:1px solid var(--gv-hairline);border-radius:5px;
    padding:3px 5px;margin-left:2px;
  }
  .gv-primary .gv-kbd{
    color:var(--gv-accent-ink);background:rgba(0,0,0,.12);border-color:rgba(0,0,0,.12);
  }

  /* Toast & Diagnose modal (outside .gv wrapper too) */
  .gv-toast{
    position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;
    display:flex;align-items:center;gap:8px;
    padding:10px 16px;border-radius:12px;
    background:rgba(19,22,28,.86);color:#eef1f5;
    backdrop-filter:blur(20px) saturate(160%);
    -webkit-backdrop-filter:blur(20px) saturate(160%);
    border:1px solid rgba(255,255,255,.14);
    box-shadow:0 12px 32px rgba(0,0,0,.38);
    font:500 13px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
    animation:gv-rise 200ms cubic-bezier(0.22,1,0.36,1);
  }
  .gv-modal{
    position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:2147483647;
    min-width:300px;max-width:90vw;
    padding:18px;border-radius:16px;
    background:rgba(19,22,28,.90);color:#eef1f5;
    backdrop-filter:blur(24px) saturate(180%);
    -webkit-backdrop-filter:blur(24px) saturate(180%);
    border:1px solid rgba(255,255,255,.14);
    box-shadow:0 18px 44px rgba(0,0,0,.46);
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
  .gv-modal button.gv-modal-primary{
    background:#2dd4bf;color:#04201c;border-color:transparent;
  }

  @keyframes gv-fade{from{opacity:0}to{opacity:1}}
  @keyframes gv-rise{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}

  @media (max-width:780px){
    .gv-horizontal .gv-tile{grid-template-columns:1fr}
    .gv-horizontal .gv-info{border-left:0;border-top:1px solid var(--gv-hairline)}
    .gv-count,.gv-kbd{display:none}
  }
  @media (prefers-reduced-transparency:reduce){
    .gv-bar,.gv-dock,.gv-viewer,.gv-viewer-head,.gv .gv-more,.gv-toast,.gv-modal{
      backdrop-filter:none;-webkit-backdrop-filter:none;
      background:var(--gv-surface);
    }
    .gv-viewer{background:var(--gv-bg)}
    .gv-toast,.gv-modal{background:#13161c}
  }
  @media (prefers-reduced-motion:reduce){
    .gv *,.gv-toast,.gv-viewer{transition:none !important;animation:none !important}
  }`;

  // Clean uniform 16px Lucide-style line SVG paths (created via createElementNS for CSP safety).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    back: [['path', { d: 'm15 18-6-6 6-6' }]],
    reload: [
      ['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }],
      ['path', { d: 'M3 3v5h5' }],
    ],
    home: [
      ['path', { d: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' }],
      ['path', { d: 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
    ],
    explore: [
      ['circle', { cx: '11', cy: '11', r: '7' }],
      ['path', { d: 'm20 20-3.5-3.5' }],
    ],
    reels: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '4' }],
      ['path', { d: 'M3 9h18' }],
      ['path', { d: 'm10 13 5 3-5 3z' }],
    ],
    messages: [
      ['path', { d: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z' }],
    ],
    notifications: [
      ['path', { d: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z' }],
    ],
    saved: [
      ['path', { d: 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z' }],
    ],
    places: [
      ['path', { d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' }],
      ['circle', { cx: '12', cy: '10', r: '3' }],
    ],
    profile: [
      ['circle', { cx: '12', cy: '8', r: '4' }],
      ['path', { d: 'M20 21a8 8 0 0 0-16 0' }],
    ],
    create: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '5' }],
      ['path', { d: 'M12 8v8' }],
      ['path', { d: 'M8 12h8' }],
    ],
    minus: [['path', { d: 'M5 12h14' }]],
    plus: [['path', { d: 'M12 5v14' }], ['path', { d: 'M5 12h14' }]],
    sun: [
      ['circle', { cx: '12', cy: '12', r: '4' }],
      ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }],
    ],
    moon: [['path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' }]],
    close: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
    download: [
      ['path', { d: 'M12 3v12' }],
      ['path', { d: 'm7 10 5 5 5-5' }],
      ['path', { d: 'M5 20h14' }],
    ],
    external: [
      ['path', { d: 'M15 3h6v6' }],
      ['path', { d: 'M10 14 21 3' }],
      ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }],
    ],
    next: [['path', { d: 'm9 18 6-6-6-6' }]],
    carousel: [
      ['rect', { x: '7', y: '7', width: '13', height: '13', rx: '2' }],
      ['path', { d: 'M4 15V6a2 2 0 0 1 2-2h9' }],
    ],
    video: [['polygon', { points: '6 4 20 12 6 20 6 4' }]],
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

  // Minimal flat optical-grid brand mark (18x18, 3 neutral panes + 1 accent pane).
  const brandMark = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('gv-mark');
    const panes = [
      [2, 2, 7, 7, 'currentColor', '0.88'],
      [11, 2, 7, 7, 'var(--gv-accent)', '1'],
      [2, 11, 7, 7, 'currentColor', '0.45'],
      [11, 11, 7, 7, 'currentColor', '0.72'],
    ];
    for (const [x, y, w, h, fill, op] of panes) {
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

  // Videos streamed through blob: URLs cannot be saved this way.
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

  const updateCount = () => {
    if (countEl) countEl.textContent = `${items.length} ảnh`;
  };

  const save = () => {
    if (viewer) return download(items[current]?.url);
    const best = [...document.querySelectorAll('img,video')]
      .filter((m) => !overlay?.contains(m) && visibleArea(m) > 40000)
      .sort((a, b) => visibleArea(b) - visibleArea(a))[0];
    if (overlay) return toast('Mở một ảnh hoặc bấm nút tải trên ô');
    if (!best) return toast('Không thấy ảnh hay video nào');
    download(sourceOf(best));
  };

  const hide = () => {
    viewer?.remove();
    viewer = null;
  };

  const show = (index) => {
    if (!items.length) return;
    hide();
    current = (index + items.length) % items.length;
    const item = items[current];
    viewer = el('div', 'gv-viewer');
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.onclick = (e) => { if (e.target === viewer || e.target === frame) hide(); };

    if (item.info?.author || item.info?.time) {
      const head = el('div', 'gv-viewer-head');
      if (item.info.author) head.appendChild(el('span', 'gv-author', item.info.author));
      if (item.info.time) head.appendChild(el('span', 'gv-time', item.info.time));
      head.appendChild(el('span', 'gv-time', `${current + 1} / ${items.length}`));
      viewer.appendChild(head);
    }

    const frame = el('div', 'gv-viewer-frame');
    if (item.isVideo && item.videoUrl) {
      const video = document.createElement('video');
      video.src = item.videoUrl;
      video.poster = item.url;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      frame.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.info?.author ? `Ảnh của ${item.info.author}` : 'Ảnh Instagram';
      frame.appendChild(img);
    }

    const dock = el('div', 'gv-dock');
    dock.append(
      button({ iconName: 'back', cls: 'gv-icon-btn', title: 'Ảnh trước (←)', onclick: () => show(current - 1) }),
      button({ iconName: 'download', label: 'Tải về', cls: 'gv-primary', title: 'Lưu vào Downloads', kbd: '⌘S', onclick: () => download(item.videoUrl || item.url) }),
    );
    if (item.link) {
      dock.appendChild(button({ iconName: 'external', label: 'Mở bài', title: 'Mở bài viết trên Instagram', onclick: () => location.assign(item.link) }));
    }
    dock.append(
      button({ iconName: 'next', cls: 'gv-icon-btn', title: 'Ảnh sau (→)', onclick: () => show(current + 1) }),
      button({ iconName: 'close', cls: 'gv-icon-btn', title: 'Đóng (Esc)', onclick: hide }),
    );

    viewer.append(frame, dock);
    overlay.appendChild(viewer);
  };

  addEventListener('keydown', (e) => {
    if (!viewer) return;
    const action = {
      Escape: hide,
      ArrowLeft: () => show(current - 1),
      ArrowRight: () => show(current + 1),
    }[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  }, true);

  const addTile = (item) => {
    const { url, link, info, isCarousel, isVideo } = item;
    const index = items.push(item) - 1;
    const tile = el('article', 'gv-tile');
    const media = el('div', 'gv-media');
    const img = document.createElement('img');
    img.src = url;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = info?.author ? `Ảnh của ${info.author}` : '';
    media.appendChild(img);

    if (isCarousel || isVideo) {
      const badges = el('div', 'gv-badges');
      if (isVideo) {
        const b = el('span', 'gv-badge');
        b.appendChild(icon('video', 12, 1.8));
        badges.appendChild(b);
      } else if (isCarousel) {
        const b = el('span', 'gv-badge');
        b.appendChild(icon('carousel', 12, 1.8));
        badges.appendChild(b);
      }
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
    if (info.caption) {
      top.appendChild(el('p', 'gv-caption', info.caption));
    } else if (!info.author && !info.time) {
      top.appendChild(el('span', 'gv-empty-meta', 'Bấm để xem ảnh lớn'));
    }
    text.appendChild(top);

    const actions = el('div', 'gv-card-actions');
    actions.appendChild(button({
      iconName: 'download',
      label: 'Tải về',
      cls: 'gv-btn-soft',
      title: 'Lưu vào Downloads',
      onclick: () => download(item.videoUrl || url),
    }));
    if (link) {
      actions.appendChild(button({
        iconName: 'external',
        label: 'Mở bài viết',
        cls: 'gv-btn-soft',
        title: 'Mở trên Instagram',
        onclick: () => location.assign(link),
      }));
    }
    text.appendChild(actions);

    tile.onclick = () => show(index);
    tile.append(media, text);
    grid.appendChild(tile);
    updateCount();
  };

  // Canonical CDN filename + shortcode extraction to prevent duplicate tiles.
  const shortcodeFrom = (href) => href?.match(/\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/)?.[1] || null;
  const canonicalMediaKey = (url) => {
    const path = url.split('?')[0];
    const file = path.split('/').pop();
    return file && file.length > 10 ? file : path;
  };

  // Best effort: Instagram's markup is not a public interface, so each field has fallbacks.
  const userFrom = (node) => node?.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1];
  const RESERVED = ['explore', 'reels', 'direct', 'accounts', 'notifications', 'stories', 'p', 'reel', 'tv'];

  const details = (article) => {
    if (!article) return {};
    const author = [...article.querySelectorAll('header a[href], a[href]')]
      .map(userFrom)
      .find((name) => name && !RESERVED.includes(name));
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
    const enAlt = clean.match(/^([\w.]{1,30})['’]s\s+(?:profile|story)/i)?.[1];
    if (enAlt) return enAlt;
    const viAlt = clean.match(/(?:của|Tin của)\s+([\w.]{1,30})/i)?.[1];
    if (viAlt) return viAlt;
    const enAria = clean.match(/Story by\s+([\w.]{1,30})/i)?.[1];
    if (enAria) return enAria;
    if (/^[\w.]{1,30}$/.test(clean) && !RESERVED.includes(clean.toLowerCase())) return clean;
    return null;
  };

  // Supports both English and Vietnamese Instagram story trays.
  const storyList = () => {
    const found = new Map();
    const candidates = document.querySelectorAll(
      'main [role="button"], main button, main [role="menuitem"], main ul li a[href*="/stories/"]'
    );
    for (const node of candidates) {
      if (node.closest('article')) continue;
      const img = node.querySelector('img');
      const src = sourceOf(img);
      if (!src) continue;
      const aria = node.getAttribute('aria-label') || '';
      const hasRing = Boolean(node.querySelector('canvas')) || /story|tin của/i.test(aria) || /\/stories\//.test(node.getAttribute('href') || '');
      if (!hasRing) continue;
      const name = [
        extractUsername(aria),
        extractUsername(img.alt),
        extractUsername(node.getAttribute('href')?.match(/\/stories\/([\w.]+)\//)?.[1]),
        ...[...node.querySelectorAll('span,div')].map((c) => c.childNodes.length === 1 ? extractUsername(c.textContent) : null),
        extractUsername(node.textContent),
      ].find(Boolean);
      if (name && !found.has(name)) found.set(name, src);
    }
    return found;
  };

  const collectStories = () => {
    if (!tray) return;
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

  // The signed-in user's name, read from Instagram's navigation even when collapsed to icons.
  const myName = () => {
    const links = [...document.querySelectorAll('a[href]')].filter((a) => {
      const u = userFrom(a);
      return u && !RESERVED.includes(u) && a.querySelector('img');
    });
    const exact = links.find((a) => {
      const label = `${a.textContent} ${a.getAttribute('aria-label') || ''} ${a.querySelector('img')?.alt || ''}`;
      return /Profile|Trang cá nhân|profile picture|Ảnh đại diện/i.test(label);
    });
    let name = userFrom(exact) || (links.length === 1 ? userFrom(links[0]) : null);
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
    toast('Chưa nhận ra tài khoản, hãy bấm Trang cá nhân trên menu Instagram');
  };

  const findCreateControl = () => {
    const iconSvg = document.querySelector(
      'svg[aria-label="New post"], svg[aria-label="Bài viết mới"], svg[aria-label="Create"], svg[aria-label="Tạo"]'
    );
    return iconSvg?.closest('a, button, [role="button"], [role="link"]') || null;
  };

  const createPost = () => {
    const control = findCreateControl();
    if (overlay) close();
    if (!control) return toast('Không tìm thấy nút Tạo, hãy bấm trên menu Instagram');
    control.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  };

  // Counts only: no names, captions or addresses.
  const diagnose = () => {
    const articles = [...document.querySelectorAll('article')];
    const info = articles.map(details);
    const report = [
      'GridView 0.2.0',
      `trang: /${location.pathname.split('/')[1] === 'explore' ? 'explore' : location.pathname === '/' ? '' : '…'}`,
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

  const isProfileAvatar = (img) => {
    if (img.closest('header') && img.closest('article')) return true;
    const alt = img.alt || '';
    return /profile picture|Ảnh đại diện/i.test(alt);
  };

  const postImages = () => [
    ...document.querySelectorAll('article img, main a[href*="/p/"] img, main a[href*="/reel/"] img'),
  ].filter((img) => {
    if (!sourceOf(img) || img.naturalWidth < 300) return false;
    if (img.closest('[aria-hidden="true"]') || isProfileAvatar(img)) return false;
    const r = img.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.width < 120 || r.height < 120)) return false;
    return true;
  });

  // Deduplicates resized/duplicate DOM images of the same post while keeping real feed order.
  const collect = () => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      if (!wanted()) { close(); return; }
    }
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

      addTile({
        url,
        link,
        info: details(article),
        isVideo,
        videoUrl,
        isCarousel,
      });
    }
  };

  const loadMore = () => window.scrollBy(0, innerHeight * 1.5);

  const layout = () => {
    if (!grid || !overlay) return;
    grid.className = `gv-grid gv-${mode}`;
    grid.style.gridTemplateColumns = mode === 'horizontal' ? '1fr' : `repeat(auto-fill,minmax(${size}px,1fr))`;
    const main = overlay.querySelector('.gv-main');
    if (main) main.classList.toggle('gv-main-square', mode === 'square');
    for (const node of overlay.querySelectorAll('[data-layout]')) {
      node.classList.toggle('gv-on', node.dataset.layout === mode);
      node.setAttribute('aria-pressed', String(node.dataset.layout === mode));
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
    overlay = grid = viewer = tray = countEl = null;
    seen.clear();
    seenPosts.clear();
    stories.clear();
    items.length = 0;
  };

  const syncThemeIcon = (btn) => {
    btn.replaceChildren(icon(dark ? 'sun' : 'moon', 16));
    const label = dark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối';
    btn.title = label;
    btn.setAttribute('aria-label', label);
  };

  const toggleTheme = (btn) => {
    dark = !dark;
    overlay?.classList.toggle('gv-light', !dark);
    if (btn) syncThemeIcon(btn);
    try { localStorage.setItem('gridview-theme', dark ? 'dark' : 'light'); } catch {}
  };

  const open = () => {
    if (overlay) return;
    if (!styled) { addStyles(); styled = true; }
    lastPath = location.pathname;

    overlay = el('div', dark ? 'gv' : 'gv gv-light');

    const barWrap = el('div', 'gv-bar-wrap');
    const bar = el('header', 'gv-bar');

    // Left cluster: history + brand + count
    const left = el('div', 'gv-group');
    const brand = el('div', 'gv-brand');
    brand.append(brandMark(), el('span', 'gv-title', 'GridView'));
    countEl = el('span', 'gv-count', '0 ảnh');
    left.append(
      button({ iconName: 'back', cls: 'gv-icon-btn gv-btn-soft', title: 'Quay lại', onclick: () => history.back() }),
      button({ iconName: 'reload', cls: 'gv-icon-btn gv-btn-soft', title: 'Tải lại', onclick: () => location.reload() }),
      brand,
      countEl,
    );

    // Center cluster: navigation capsule
    const nav = el('nav', 'gv-capsule');
    nav.setAttribute('aria-label', 'Điều hướng Instagram');
    const path = location.pathname;
    const navItem = (iconName, title, match, onclick, extraCls = '') =>
      button({
        iconName,
        title,
        cls: `gv-icon-btn ${match ? 'gv-nav-active' : ''} ${extraCls}`.trim(),
        onclick,
      });

    nav.append(
      navItem('home', 'Trang chủ', path === '/', () => go('/')),
      navItem('explore', 'Khám phá', path === '/explore/' || path === '/explore', () => go('/explore/')),
      navItem('reels', 'Reels', path.startsWith('/reels'), () => go('/reels/')),
      navItem('messages', 'Tin nhắn', path.startsWith('/direct'), () => go('/direct/inbox/')),
      navItem('notifications', 'Thông báo', path.startsWith('/notifications'), () => go('/notifications/')),
      el('span', 'gv-divider'),
      navItem('saved', 'Đã lưu', path.includes('/saved'), () => goMine('saved/')),
      navItem('places', 'Địa điểm', path.startsWith('/explore/locations'), () => go('/explore/locations/')),
      navItem('profile', 'Trang cá nhân', false, () => goMine('')),
      navItem('create', 'Đăng bài', false, createPost, 'gv-btn-create'),
    );

    // Right cluster: layout segmented control + utility icons
    const right = el('div', 'gv-group');
    const seg = el('div', 'gv-capsule');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Bố cục hiển thị');
    for (const [id, label] of LAYOUTS) {
      const node = button({ label, cls: 'gv-seg', title: `Bố cục ${label}`, onclick: () => setLayout(id) });
      node.dataset.layout = id;
      seg.appendChild(node);
    }

    const utils = el('div', 'gv-capsule');
    const themeBtn = button({ iconName: dark ? 'sun' : 'moon', cls: 'gv-icon-btn', title: 'Sáng / tối', onclick: () => toggleTheme(themeBtn) });
    syncThemeIcon(themeBtn);
    utils.append(
      button({ iconName: 'minus', cls: 'gv-icon-btn', title: 'Ô nhỏ hơn (Cmd+-)', onclick: () => resize(-40) }),
      button({ iconName: 'plus', cls: 'gv-icon-btn', title: 'Ô lớn hơn (Cmd+=)', onclick: () => resize(40) }),
      themeBtn,
      button({ iconName: 'close', cls: 'gv-icon-btn', title: 'Đóng lưới (Cmd+G)', onclick: () => { remember(false); close(); } }),
    );
    right.append(seg, utils);

    bar.append(left, nav, right);
    barWrap.appendChild(bar);

    const storiesWrap = el('div', 'gv-stories-wrap');
    tray = el('div', 'gv-stories');
    storiesWrap.appendChild(tray);

    const main = el('main', 'gv-main');
    grid = el('div', 'gv-grid');
    const more = button({ label: 'Tải thêm ảnh', cls: 'gv-more', title: 'Cuộn để tải thêm bài viết', onclick: loadMore });
    main.append(grid, more);

    overlay.append(barWrap, storiesWrap, main);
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

  // Watch continuously so SPA navigation back to Home/Explore also works cleanly.
  setInterval(() => {
    if (overlay && location.pathname !== lastPath && !wanted()) {
      close();
    } else if (!overlay && wanted() && postImages().length >= 3) {
      open();
    }
  }, 800);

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
