  const RE_RELATIVE_FONT_FACE = /@font-face\s*\{[^}]*url\s*\(\s*["']?\.\.\/fonts\/[^)]*\)[^}]*\}/gi;

  const stripRelativeFontFaces = (css) => {
    if (typeof css !== 'string') return '';
    return css.replace(RE_RELATIVE_FONT_FACE, '').replace(/\n{3,}/g, '\n\n').trim();
  };

  const OVERLAY_BASE_CSS = `
.rk-discreet [data-rk-ui],
html.rk-discreet [data-rk-ui] {
  display: none !important;
}

html.rk-discreet #rk-toast-host:has(.rk-toast-allow-discreet) {
  display: flex !important;
}

html.rk-discreet .rk-toast-allow-discreet {
  display: block !important;
}

#rk-toast-host {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.rk-toast {
  pointer-events: auto;
  max-width: min(420px, calc(100vw - 32px));
  padding: 9px 14px;
  border-radius: var(--rk-radius-card, 14px);
  border: 1px solid var(--rk-rim, rgba(255, 255, 255, 0.16));
  background: var(--rk-glass-strong, rgba(18, 20, 26, 0.92));
  color: var(--rk-ink, #f3f5f8);
  font-family: var(--rk-active-font, var(--rk-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif));
  font-size: calc(13px * var(--rk-scale, 1));
  font-weight: 500;
  line-height: 1.35;
  box-shadow: var(--rk-shadow, 0 18px 48px rgba(0, 0, 0, 0.45));
  backdrop-filter: var(--rk-blur, blur(24px) saturate(180%));
  -webkit-backdrop-filter: var(--rk-blur, blur(24px) saturate(180%));
  transition: opacity 180ms var(--rk-ease, ease), transform 180ms var(--rk-ease, ease);
}

.rk-toast[data-kind="error"] {
  border-color: var(--rk-danger, #ff6b7a);
}

.rk-toast[data-kind="success"] {
  border-color: var(--rk-accent, #F99131);
}

.rk-toast[data-kind="info"] {
  border-color: var(--rk-rim, rgba(255, 255, 255, 0.16));
}
`.trim();

  const injectedStyles = new Map();

  const injectStyle = (id, cssText) => {
    if (injectedStyles.has(id)) return injectedStyles.get(id);
    if (!document || !cssText) return null;

    if (
      typeof CSSStyleSheet === 'function' &&
      Array.isArray(document.adoptedStyleSheets)
    ) {
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(cssText);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        injectedStyles.set(id, sheet);
        return sheet;
      } catch {
        // Fall back to <style> element below.
      }
    }

    const parent = document.head || document.documentElement;
    if (!parent) return null;
    const style = document.createElement('style');
    style.setAttribute('data-rk-style', id);
    style.textContent = cssText;
    parent.appendChild(style);
    injectedStyles.set(id, style);
    return style;
  };

  const injectTokens = () => {
    const rawTokens = typeof __ROCKET_TOKENS_CSS === 'string' ? __ROCKET_TOKENS_CSS : '';
    const cleaned = stripRelativeFontFaces(rawTokens);
    const combined = cleaned ? `${cleaned}\n\n${OVERLAY_BASE_CSS}` : OVERLAY_BASE_CSS;
    return injectStyle('tokens', combined);
  };

  RocketCore.stripRelativeFontFaces = stripRelativeFontFaces;
  RocketCore.injectStyle = injectStyle;
  RocketCore.injectTokens = injectTokens;
