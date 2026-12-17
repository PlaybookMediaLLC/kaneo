const STYLE_ID = "quackback-widget-styles";

// The panel CSS is side-specific (corner offset + transform origin), so the
// element is rewritten when the side changes after creation — e.g. the server
// config's position landing after an idle-time panel preload.
let currentSide: "left" | "right" | null = null;

export function ensureStyles(side: "left" | "right"): void {
  const existing = document.getElementById(STYLE_ID);
  if (existing && currentSide === side) return;
  currentSide = side;
  const el = existing ?? document.createElement("style");
  el.id = STYLE_ID;
  const p = ".quackback-";
  el.textContent =
    `${p}launcher{contain:layout style}` +
    `${p}launcher:focus-visible,${p}bubble button:focus-visible,${p}panel-close:focus-visible{outline:2px solid #71665c;outline-offset:3px}` +
    `${p}occluded{opacity:0!important;pointer-events:none!important;transform:scale(.92)!important}` +
    `${p}panel{position:fixed;z-index:2147483647;overflow:hidden;pointer-events:none;bottom:16px;${side}:16px;width:384px;height:min(760px,calc(100dvh - 32px));box-sizing:border-box;border:1px solid rgba(0,0,0,.08);border-radius:20px;box-shadow:0 18px 40px -16px rgba(40,38,36,.16),0 4px 16px -8px rgba(40,38,36,.08);opacity:0;transform:scale(0);transform-origin:bottom ${side};transition:opacity 280ms cubic-bezier(.34,1.56,.64,1),transform 280ms cubic-bezier(.34,1.56,.64,1),width 520ms cubic-bezier(.26,1,.32,1),height 520ms cubic-bezier(.26,1,.32,1)}` +
    `@media(min-width:761px){${p}panel${p}expanded{width:min(480px,calc(100vw - 32px));height:min(860px,calc(100dvh - 32px))}${p}backdrop{display:none!important}}` +
    `${p}panel${p}open{opacity:1;transform:scale(1);pointer-events:auto}` +
    `${p}panel-close{position:absolute;top:12px;right:14px;width:32px;height:32px;border:0;border-radius:50%;background:#fff;color:#374151;display:grid;place-items:center;cursor:pointer}` +
    `${p}panel${p}closing{opacity:0;transform:scale(0);pointer-events:none;transition:opacity 200ms cubic-bezier(.4,0,1,1),transform 200ms cubic-bezier(.4,0,1,1)}` +
    `@media(max-width:760px){${p}panel{inset:0;width:100%;height:100vh;height:100dvh;border:0;border-radius:0;box-shadow:none;opacity:1;visibility:hidden;transform:translateY(100%);transform-origin:center;transition:transform 300ms cubic-bezier(.4,0,.2,1),visibility 0s linear 300ms}${p}panel${p}open{transform:translateY(0);visibility:visible;transition:transform 300ms cubic-bezier(.4,0,.2,1),visibility 0s linear 0s}${p}panel${p}closing{transform:translateY(100%);visibility:hidden;transition:transform 200ms cubic-bezier(.4,0,1,1),visibility 0s linear 200ms}}` +
    `${p}backdrop{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:opacity 200ms ease}` +
    `${p}backdrop${p}open{opacity:1;pointer-events:auto}` +
    `${p}panel${p}inline{position:relative;inset:auto;z-index:auto;width:100%;height:100%;min-height:480px;opacity:1;transform:none;visibility:visible;pointer-events:auto;box-shadow:none;border-radius:12px;transition:none}` +
    `@media(prefers-reduced-motion:reduce){${p}panel,${p}backdrop,${p}launcher,${p}launcher *,${p}bubble{transition:none!important}${p}launcher{transform:none!important}}` +
    `@media(forced-colors:active){${p}launcher,${p}bubble,${p}panel{border:1px solid CanvasText!important}${p}launcher:focus-visible,${p}bubble button:focus-visible,${p}panel-close:focus-visible{outline:2px solid Highlight!important}}`;
  if (!existing) document.head.appendChild(el);
}

// The host only needs two icons. A single stroke describes their outlines
// without bundling the full filled paths used inside the iframe.
export function svgIcon(size: number, icon: "chat" | "close") {
  const path =
    icon === "chat"
      ? "M45 176a96 96 0 1 1 35 35L32 224Z"
      : "M56 56l144 144m0-144L56 200";
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

export function removeStyles(): void {
  document.getElementById(STYLE_ID)?.remove();
  currentSide = null;
}
