import { client } from "@kaneo/libs";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/providers/auth-provider/hooks/use-auth";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { useUserPreferencesStore } from "@/store/user-preferences";

type QuillsFn = (method: string, ...args: unknown[]) => unknown;

function getQuills(): QuillsFn | undefined {
  return (window as unknown as { Quills?: QuillsFn }).Quills;
}

function resolveWidgetTheme(theme: "light" | "dark" | "system"): string {
  return theme === "system" ? "auto" : theme;
}

function ensureWidgetScript(src: string, onReady: () => void): () => void {
  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-albus-support-sdk="true"]`,
  );
  if (existing && existing.src === src) {
    if (getQuills()) onReady();
    else existing.addEventListener("load", onReady, { once: true });
    return () => existing.removeEventListener("load", onReady);
  }
  existing?.remove();
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  script.dataset.albusSupportSdk = "true";
  script.addEventListener("load", onReady, { once: true });
  document.head.appendChild(script);
  return () => script.removeEventListener("load", onReady);
}

async function fetchSignedSupportToken(): Promise<string | null> {
  try {
    const res = await client.user["support-widget-token"].$get();
    if (!res.ok) return null;
    const data = await res.json();
    return data.enabled ? data.ssoToken : null;
  } catch {
    return null;
  }
}

export function AlbusSupportWidget() {
  const { data: config } = useGetConfig();
  const { user } = useAuth();
  const theme = useUserPreferencesStore((s) => s.theme);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const identifiedUserRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  const supportWidget = config?.supportWidget ?? null;
  const workspace = supportWidget?.workspace ?? "";
  const rawInstanceUrl = supportWidget?.instanceUrl ?? "";

  useEffect(() => {
    if (!workspace) return;
    const instanceUrl = rawInstanceUrl || window.location.origin;
    const sdkUrl = `${instanceUrl.replace(/\/$/, "")}/api/quills-public/${encodeURIComponent(workspace)}/widget/sdk.js`;
    let cancelled = false;

    const detach = ensureWidgetScript(sdkUrl, () => {
      if (cancelled) return;
      const quills = getQuills();
      if (!quills) return;
      quills("init", {
        instanceUrl,
        workspace,
        theme: resolveWidgetTheme(themeRef.current),
        placement: "right",
      });
      initializedRef.current = true;
    });
    return () => {
      cancelled = true;
      detach();
    };
  }, [workspace, rawInstanceUrl]);

  useEffect(() => {
    if (!initializedRef.current) return;
    getQuills()?.("setTheme", resolveWidgetTheme(theme));
  }, [theme]);

  useEffect(() => {
    if (!workspace) return;
    if (!user?.id) {
      if (identifiedUserRef.current) {
        identifiedUserRef.current = null;
        void getQuills()?.("logout");
      }
      return;
    }
    if (identifiedUserRef.current === user.id) return;
    let cancelled = false;
    void fetchSignedSupportToken().then((ssoToken) => {
      if (cancelled || !ssoToken) return;
      identifiedUserRef.current = user.id;
      void getQuills()?.("identify", { ssoToken });
    });
    return () => {
      cancelled = true;
    };
  }, [workspace, user?.id]);

  return null;
}
