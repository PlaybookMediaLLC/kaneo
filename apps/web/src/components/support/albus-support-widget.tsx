import { client } from "@kaneo/libs";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/providers/auth-provider/hooks/use-auth";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useUserPreferencesStore } from "@/store/user-preferences";

type QuillsFn = (method: string, ...args: unknown[]) => unknown;
type IdentifyEventPayload = { success?: boolean; anonymous?: boolean };

const SUPPORT_FALLBACK_EMAIL = "support@usealbus.app";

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

function syncWidgetContext(
  pathname: string,
  workspaceId: string | null,
  workspaceSlug: string | null,
): void {
  const quills = getQuills();
  if (!quills) return;
  if (pathname) quills("setPageContext", { pathname });
  quills("metadata", {
    surface: "app",
    workspaceId: workspaceId ?? null,
    workspaceSlug: workspaceSlug ?? null,
  });
}

function attachIdentifyRetry(
  quills: QuillsFn,
  isCancelled: () => boolean,
): () => void {
  let retried = false;
  const onIdentify = (payload: IdentifyEventPayload) => {
    if (retried || payload?.success || payload?.anonymous || isCancelled()) {
      return;
    }
    retried = true;
    void fetchSignedSupportToken().then((freshToken) => {
      if (!isCancelled() && freshToken) {
        void getQuills()?.("identify", { ssoToken: freshToken });
      }
    });
  };
  const unsub = quills("on", "identify", onIdentify);
  return typeof unsub === "function" ? (unsub as () => void) : () => {};
}

function applyWidgetIdentity(params: {
  quills: QuillsFn;
  instanceUrl: string;
  workspace: string;
  theme: "light" | "dark" | "system";
  ssoToken: string | null;
  identityKey: string;
  initializedRef: { current: boolean };
  identifiedKeyRef: { current: string | null };
}): void {
  const { quills, ssoToken, identityKey, initializedRef, identifiedKeyRef } =
    params;
  if (!initializedRef.current) {
    quills("init", {
      instanceUrl: params.instanceUrl,
      workspace: params.workspace,
      theme: resolveWidgetTheme(params.theme),
      placement: "right",
      preload: "idle",
      fallbackEmail: SUPPORT_FALLBACK_EMAIL,
      ...(ssoToken ? { identity: { ssoToken } } : {}),
      onLoadError: (err: { code: string; message: string }) => {
        if (import.meta.env.DEV) {
          console.warn("[albus-support] widget load error", err);
        }
      },
    });
    initializedRef.current = true;
    if (ssoToken) identifiedKeyRef.current = identityKey;
    return;
  }
  if (ssoToken && identifiedKeyRef.current !== identityKey) {
    identifiedKeyRef.current = identityKey;
    void quills("identify", { ssoToken });
  }
}

export function AlbusSupportWidget() {
  const { data: config } = useGetConfig();
  const { user } = useAuth();
  const { data: activeWorkspace } = useActiveWorkspace();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const theme = useUserPreferencesStore((s) => s.theme);

  const themeRef = useRef(theme);
  themeRef.current = theme;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const initializedRef = useRef(false);
  const identifiedKeyRef = useRef<string | null>(null);

  const workspace = config?.supportWidget?.workspace ?? "";
  const rawInstanceUrl = config?.supportWidget?.instanceUrl ?? "";
  const activeWorkspaceId = activeWorkspace?.id ?? null;
  const activeWorkspaceSlug = activeWorkspace?.slug ?? null;

  useEffect(() => {
    if (initializedRef.current) {
      getQuills()?.("setTheme", resolveWidgetTheme(theme));
    }
  }, [theme]);

  useEffect(() => {
    if (initializedRef.current) {
      syncWidgetContext(pathname, activeWorkspaceId, activeWorkspaceSlug);
    }
  }, [pathname, activeWorkspaceId, activeWorkspaceSlug]);

  useEffect(() => {
    if (!workspace) return;
    if (!user?.id) {
      if (identifiedKeyRef.current) {
        identifiedKeyRef.current = null;
        void getQuills()?.("logout");
      }
      return;
    }

    const identityKey = `${user.id}:${activeWorkspaceId ?? ""}`;
    const instanceUrl = rawInstanceUrl || window.location.origin;
    const sdkUrl = `${instanceUrl.replace(/\/$/, "")}/api/quills-public/${encodeURIComponent(workspace)}/widget/sdk.js`;
    let cancelled = false;
    let detachScript: (() => void) | undefined;
    let unsubIdentify: (() => void) | undefined;

    void fetchSignedSupportToken().then((ssoToken) => {
      if (cancelled) return;
      detachScript = ensureWidgetScript(sdkUrl, () => {
        const quills = getQuills();
        if (cancelled || !quills) return;
        applyWidgetIdentity({
          quills,
          instanceUrl,
          workspace,
          theme: themeRef.current,
          ssoToken,
          identityKey,
          initializedRef,
          identifiedKeyRef,
        });
        unsubIdentify = attachIdentifyRetry(quills, () => cancelled);
        syncWidgetContext(
          pathnameRef.current,
          activeWorkspaceId,
          activeWorkspaceSlug,
        );
      });
    });

    return () => {
      cancelled = true;
      detachScript?.();
      unsubIdentify?.();
    };
  }, [
    workspace,
    rawInstanceUrl,
    user?.id,
    activeWorkspaceId,
    activeWorkspaceSlug,
  ]);

  return null;
}
