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
  el.textContent = (
    `~launcher,~panel{z-index:2147483647}` +
    `~bubble,~backdrop{z-index:2147483646}` +
    `~launcher{contain:layout style;padding:0;font:600 14px system-ui,sans-serif;transition:opacity .2s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1),background-color .18s ease-out}` +
    `~launcher,~card>button:last-child{box-shadow:0 2px 10px #0002}` +
    `~launcher,~launcher>span:last-child,~bubble>button:last-child,~panel-close{align-items:center;justify-content:center}` +
    `~launcher,~bubble button,~panel-close{border:0;cursor:pointer}` +
    `~launcher>span:last-child,~panel{box-sizing:border-box}` +
    `~launcher>span:last-child,~panel,~backdrop{pointer-events:none}` +
    `~launcher>span:last-child{position:absolute;top:-2px;inset-inline-end:-2px;min-width:20px;height:20px;padding:0 5px;border-radius:99px;background:#dc2626;font:600 11px/1 system-ui,sans-serif;box-shadow:0 0 0 2px #fff}` +
    `~bubble{align-items:center;gap:8px;font:13px/1.35 system-ui,sans-serif}` +
    `~bubble:not(~card),~card em,~card span>span:last-child{background:#fff;color:#111827}` +
    `~bubble:not(~card),~card>button:first-child,~panel{box-shadow:0 12px 32px #0004,0 4px 12px #0002}` +
    `~bubble:not(~card){max-width:260px;padding:10px 12px;border-radius:14px}` +
    `~bubble>button:first-child{flex:1;background:none;color:inherit;font:inherit;text-align:start;padding:2px 0;min-height:24px}` +
    `~bubble>button:last-child,~panel-close{display:flex;border-radius:50%;color:#374151}` +
    `~bubble>button:last-child{flex-shrink:0;padding:0;background:none}` +
    `~launcher>span:last-child,~bubble~card>button{color:#fff}` +
    `~card>button:first-child,~panel{overflow:hidden;border-radius:20px}` +
    `~card>button:last-child,~panel-close{position:absolute;top:12px;inset-inline-end:12px}` +
    `~card{width:min(320px,100vw - 32px)}` +
    `~card>button:first-child{position:relative;display:block;width:100%;padding:0;background:#111827}` +
    `~card>button:last-child{background:#000d}` +
    `~card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}` +
    `~card>button>span{position:relative;display:flex;flex-direction:column;align-items:start;gap:8px;padding:16px;min-height:200px;background:linear-gradient(#0004,#000d)}` +
    `~card em,~card span>span:last-child{display:inline-flex;align-items:center;border-radius:99px;font:600 12px/1 system-ui,sans-serif}` +
    `~card em{margin-bottom:auto;margin-inline-end:36px;gap:6px;padding:5px 10px}` +
    `~card i{width:8px;height:8px;border-radius:50%;background:#16a34a}` +
    `~card b,~card small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}` +
    `~card b{font:600 16px/1.3 system-ui,sans-serif}~card small{color:#fffd}` +
    `~card span>span:last-child{margin-top:4px;align-self:end;padding:8px 12px}` +
    `~launcher:focus-visible,~bubble button:focus-visible,~panel-close:focus-visible{outline:2px solid #71665c;outline-offset:3px}` +
    `~card button:focus-visible{outline-color:#fff;box-shadow:0 0 0 4px #111827}` +
    `~occluded{opacity:0!important;pointer-events:none!important;transform:scale(.92)!important}` +
    `~panel{position:fixed;bottom:16px;${side}:16px;width:384px;height:min(760px,100dvh - 32px);border:1px solid #0001;opacity:0;transform:scale(.94);transform-origin:bottom ${side};transition:opacity .2s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1)}` +
    `@media(min-width:761px){~panel~expanded{width:min(480px,100vw - 32px);height:min(860px,100dvh - 32px)}~backdrop{display:none!important}}` +
    `~panel~open{opacity:1;transform:scale(1);pointer-events:auto}` +
    `~panel-close{width:32px;height:32px;background:#fff}` +
    `~panel~closing{opacity:0;transform:scale(.95);pointer-events:none;transition-duration:.15s}` +
    `@media(max-width:760px){~panel{inset:0;width:100%;height:100dvh;border:0;border-radius:0;box-shadow:none;opacity:1;visibility:hidden;transform:translateY(100%);transform-origin:center;transition:transform .28s cubic-bezier(.23,1,.32,1),visibility 0s .28s}~panel~open{transform:translateY(0);visibility:visible;transition-delay:0s}~panel~closing{transform:translateY(100%);visibility:hidden;transition:transform .2s cubic-bezier(.23,1,.32,1),visibility 0s .2s}}` +
    `~backdrop{position:fixed;inset:0;background:#0006;opacity:0;transition:opacity .18s ease-out}` +
    `~backdrop~open{opacity:1;pointer-events:auto}` +
    `~panel~inline{position:relative;inset:auto;z-index:auto;width:100%;height:100%;min-height:480px;opacity:1;transform:none;visibility:visible;pointer-events:auto;box-shadow:none;border-radius:14px;transition:none}` +
    `@media(prefers-reduced-motion:reduce){~panel,~backdrop,~launcher,~launcher *,~bubble{transition:none!important}~launcher,~bubble{transform:none!important}}` +
    `@media(forced-colors:active){~launcher,~bubble,~panel{border:1px solid CanvasText!important}~launcher:focus-visible,~bubble button:focus-visible,~panel-close:focus-visible{outline:2px solid Highlight!important}}`
  ).replace(/~/g, ".quackback-");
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
