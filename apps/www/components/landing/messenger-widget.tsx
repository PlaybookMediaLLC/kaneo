"use client";

import Script from "next/script";
import { messengerScriptUrl } from "@/lib/messenger";

declare global {
  interface Window {
    Quills?: (method: string, ...args: unknown[]) => unknown;
  }
}

// Our own messenger, as chatwoot.com runs theirs. The script reads the instance and workspace
// from its own URL, so `init` needs no options (packages/widget/README.md).
export function MessengerWidget() {
  if (!messengerScriptUrl) return null;
  return (
    <Script
      src={messengerScriptUrl}
      strategy="lazyOnload"
      onLoad={() => window.Quills?.("init")}
    />
  );
}
