import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { usePortalDocumentBranding } from "./use-portal-document-branding";

function Probe({
  brandName,
  faviconUrl,
}: {
  brandName?: string;
  faviconUrl?: string | null;
}) {
  usePortalDocumentBranding({ brandName, faviconUrl });
  return null;
}

describe("usePortalDocumentBranding", () => {
  it("syncs favicon and application-name meta tags and cleans up on unmount", () => {
    const view = renderComponent(
      <Probe
        brandName="Acme Portal"
        faviconUrl="/api/quills-public/ws_1/branding/favicon?v=abc"
      />,
    );
    const appMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="application-name"]',
    );
    const iconLink =
      document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    expect(appMeta?.getAttribute("content")).toBe("Acme Portal");
    expect(iconLink?.getAttribute("href")).toBe(
      "/api/quills-public/ws_1/branding/favicon?v=abc",
    );
    view.unmount();
    expect(document.querySelector('meta[name="application-name"]')).toBeNull();
    expect(document.querySelector('link[rel="icon"]')).toBeNull();
  });
});
