import type {
  QuillsNativeConfig,
  QuillsOpenTarget,
  QuillsTheme,
} from "./types.js";

const EVENTS = [
  "ready",
  "open",
  "close",
  "identify",
  "unread",
  "presence",
  "statechange",
  "email-submitted",
  "conversation:started",
  "message:sent",
  "agent:handoff",
  "post:created",
  "vote",
  "comment:created",
  "announcement",
  "error",
];

function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function assertHttpUrl(raw: string, field: string): string {
  const parsed = new URL(raw);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Quills: ${field} must be an http(s) URL`);
  }
  return raw.replace(/\/+$/, "");
}

export function sdkScriptUrlFor(config: QuillsNativeConfig): string {
  if (config.baseUrl) {
    return `${assertHttpUrl(config.baseUrl, "baseUrl")}/sdk.js`;
  }
  const origin = assertHttpUrl(config.instanceUrl, "instanceUrl");
  return `${origin}/api/quills-public/${encodeURIComponent(config.workspace)}/widget/sdk.js`;
}

/**
 * Generates the self-contained HTML loaded into `react-native-webview` with
 * `baseUrl: config.baseUrl ?? config.instanceUrl`. Posts events via `window.ReactNativeWebView.postMessage`.
 */
export function buildReactNativeWidgetHtml(
  config: QuillsNativeConfig,
  options?: { theme?: QuillsTheme; initialView?: string },
): string {
  const init: Record<string, unknown> = {
    container: "#quills",
    announcements: "none",
    mode: config.mode ?? "support",
    ...(config.baseUrl && { baseUrl: config.baseUrl.replace(/\/+$/, "") }),
    ...(config.locale && { locale: config.locale }),
    ...(options?.theme && { theme: options.theme }),
    ...(options?.initialView && { initialView: options.initialView }),
    ...(config.tabs && { tabs: config.tabs }),
    ...(config.allowedBoards?.length && {
      allowedBoards: config.allowedBoards,
    }),
    ...(config.changelogCategories?.length && {
      changelogCategories: config.changelogCategories,
    }),
    ...(config.fallbackEmail && { fallbackEmail: config.fallbackEmail }),
  };

  return [
    "<!doctype html>",
    '<html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    "<style>html,body,#quills{margin:0;padding:0;height:100%;background:transparent}</style>",
    '</head><body><div id="quills"></div>',
    `<script src="${escapeAttr(sdkScriptUrlFor(config))}"></script>`,
    "<script>(function(){",
    "var rn=window.ReactNativeWebView;",
    "function send(type,payload){if(rn&&rn.postMessage)rn.postMessage(JSON.stringify({type:type,payload:payload===undefined?null:payload}));}",
    'if(typeof window.Quills!=="function")return send("error",{code:"sdk_unavailable",message:"The widget script did not load"});',
    `${safeJson(EVENTS)}.forEach(function(n){window.Quills("on",n,function(p){send(n,p);});});`,
    "window.quillsRN={",
    'identify:function(t){window.Quills("identify",t?{ssoToken:t}:undefined);},',
    'open:function(o){window.Quills("open",o);},',
    'setTheme:function(v){window.Quills("setTheme",v);},',
    'setLocale:function(v){window.Quills("setLocale",v);},',
    'metadata:function(p){window.Quills("metadata",p);},',
    'logout:function(c){if(c)window.Quills("destroy",{clearConversationData:true});else window.Quills("logout");}',
    "};",
    `window.Quills("init",${safeJson(init)});`,
    "})();</script></body></html>",
  ].join("");
}

export const rnBridgeScripts = {
  identify: (token: string | null) =>
    `window.quillsRN&&window.quillsRN.identify(${safeJson(token)});true;`,
  open: (target: QuillsOpenTarget) =>
    `window.quillsRN&&window.quillsRN.open(${safeJson(target)});true;`,
  setTheme: (theme: QuillsTheme) =>
    `window.quillsRN&&window.quillsRN.setTheme(${safeJson(theme)});true;`,
  setLocale: (locale: string) =>
    `window.quillsRN&&window.quillsRN.setLocale(${safeJson(locale)});true;`,
  metadata: (patch: Record<string, string>) =>
    `window.quillsRN&&window.quillsRN.metadata(${safeJson(patch)});true;`,
  logout: (clearConversationData = false) =>
    `window.quillsRN&&window.quillsRN.logout(${clearConversationData ? "true" : "false"});true;`,
};

export interface BridgeMessage {
  type: string;
  payload: unknown;
}

export function parseBridgeMessage(raw: string): BridgeMessage | null {
  try {
    const parsed = JSON.parse(raw) as { type?: unknown; payload?: unknown };
    if (typeof parsed?.type !== "string") return null;
    return { type: parsed.type, payload: parsed.payload ?? null };
  } catch {
    return null;
  }
}
