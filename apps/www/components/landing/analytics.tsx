import { brand } from "@kaneo/branding";
import Script from "next/script";
import { plausibleScriptUrl } from "@/lib/analytics";

// Cookie-free page views and CTA clicks; nothing loads unless the script URL is set.
export function Analytics() {
  if (!plausibleScriptUrl) return null;
  return (
    <Script
      src={plausibleScriptUrl}
      data-domain={new URL(brand.publicUrl).host}
      strategy="afterInteractive"
    />
  );
}
