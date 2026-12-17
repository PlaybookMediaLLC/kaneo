import { portalHref } from "../core/portal-href.ts";
import type { Viewer } from "../core/types";
import type { GetPublicHelpCenterScriptResponse } from "../api/help-center/get-public-help-center-script";

type Script = NonNullable<GetPublicHelpCenterScriptResponse["script"]>;
export function helpCenterScriptPage(url: URL, workspaceId: string) {
  const root = portalHref(workspaceId, "hc");
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.searchParams.has("preview") ||
    url.hash
  )
    return null;
  if (url.pathname !== root && !url.pathname.startsWith(root + "/"))
    return null;
  return url.pathname.slice(root.length - 3);
}

export function scriptDocument(source: Script, url: URL, workspaceId: string) {
  const path = helpCenterScriptPage(url, workspaceId);
  if (!path || url.origin !== `https://${source.domain}`) return null;
  const collector =
    source.collector &&
    /^https:\/\/[a-z0-9.-]+(?::\d+)?$/.test(source.collector)
      ? source.collector
      : "'none'";
  const nonce = crypto.randomUUID();
  const policy = `default-src 'none'; script-src 'nonce-${nonce}'; connect-src ${collector}; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'`;
  // Script text never enters the application document. Escaping script end tags
  // also keeps quoted examples inside this one executable element.
  const code = source.code.replace(
    /<\/script/gi,
    (match) => "<\\/" + match.slice(2),
  );
  const page = encodeURI(path).replaceAll("'", "%27");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"></head><body data-page="${page}"><script nonce="${nonce}">${code}</script></body></html>`;
}

export function scriptRequest(
  workspace: string,
  viewer: Viewer,
  ready: boolean,
) {
  const eligible =
    ready &&
    !!workspace &&
    viewer.kind === "anonymous" &&
    window.self === window.top &&
    "credentialless" in HTMLIFrameElement.prototype &&
    helpCenterScriptPage(new URL(window.location.href), workspace);
  return { param: { workspace: eligible ? workspace : "" } };
}
