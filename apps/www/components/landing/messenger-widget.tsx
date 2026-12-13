"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";
import { messengerScriptUrl } from "@/lib/messenger";
import { resolveIsDark, THEME_CHANGE_EVENT } from "@/lib/theme";

declare global {
  interface Window {
    Quills?: (method: string, ...args: unknown[]) => unknown;
  }
}

const SUPPORT_FALLBACK_EMAIL = "support@usealbus.app";

function currentWidgetTheme(): "dark" | "light" {
  return resolveIsDark() ? "dark" : "light";
}

function syncMarketingPageContext(pathname: string | null): void {
  if (!pathname) return;
  window.Quills?.("setPageContext", { pathname });
  window.Quills?.("metadata", { surface: "www", pagePath: pathname });
}

// Our own messenger, as chatwoot.com runs theirs. The script reads the instance and workspace
// from its own URL, so `init` supplies theme, fallback email, and page context.
export function MessengerWidget() {
  const pathname = usePathname();

  useEffect(() => {
    if (!messengerScriptUrl) return;
    const syncTheme = () => {
      window.Quills?.("setTheme", currentWidgetTheme());
    };
    window.addEventListener(THEME_CHANGE_EVENT, syncTheme);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, syncTheme);
  }, []);

  useEffect(() => {
    if (!messengerScriptUrl) return;
    syncMarketingPageContext(pathname);
  }, [pathname]);

  if (!messengerScriptUrl) return null;
  return (
    <Script
      src={messengerScriptUrl}
      strategy="lazyOnload"
      onLoad={() => {
        window.Quills?.("init", {
          theme: currentWidgetTheme(),
          fallbackEmail: SUPPORT_FALLBACK_EMAIL,
        });
        syncMarketingPageContext(pathname);
      }}
    />
  );
}
