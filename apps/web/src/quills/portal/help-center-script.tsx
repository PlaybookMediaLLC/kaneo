import { useCallback } from "react";
import type { useGetPublicHelpCenterScript } from "../hooks/help-center/use-get-public-help-center-script";
import { scriptDocument } from "./help-center-script-document";
export interface HelpCenterScriptProps {
  workspaceId: string;
  result: ReturnType<typeof useGetPublicHelpCenterScript>;
}
export function HelpCenterScript({
  workspaceId,
  result,
}: HelpCenterScriptProps) {
  const url = window.location.href;
  const source =
    result.isFetchedAfterMount && result.isSuccess ? result.data.script : null;
  const mount = useCallback(
    (frame: HTMLIFrameElement | null) => {
      if (!frame || !source) return;
      const html = scriptDocument(source, new URL(url), workspaceId);
      if (!html) return;
      frame.setAttribute("credentialless", "");
      frame.srcdoc = html;
    },
    [workspaceId, source, url],
  );
  if (!source || source.domain !== window.location.hostname) return null;
  return (
    <iframe
      hidden
      aria-hidden="true"
      tabIndex={-1}
      title={source.domain}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts"
      ref={mount}
    />
  );
}
