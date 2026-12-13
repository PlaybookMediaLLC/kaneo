import { useCallback, useMemo } from "react";
import {
  QuillsSupportAgent,
  type QuillsWidgetProps,
} from "../react/QuillsWidget.js";

export {
  AlbusWidget,
  AlbusSupportAgent,
  QuillsWidget,
  QuillsSupportAgent,
  useAlbusInit,
  useAlbus,
  useAlbusEvent,
  useAlbusState,
  useAlbusSupport,
  useQuillsInit,
  useQuills,
  useQuillsEvent,
  useQuillsState,
  useQuillsSupport,
  Albus,
  Quills,
} from "../react/index.js";

export type {
  AlbusWidgetProps,
  UseAlbusInitOptions,
  QuillsWidgetProps,
  UseQuillsInitOptions,
  InitOptions,
  Identity,
  OpenOptions,
  WidgetState,
  WidgetUser,
  WidgetMode,
  WidgetTabKey,
  WidgetViewName,
} from "../react/index.js";

export interface QuillsNextSupportProps extends Omit<
  QuillsWidgetProps,
  "getIdentityToken" | "hidden"
> {
  /** Pass `usePathname()` from `next/navigation` to sync SPA page context and route hiding. */
  pathname?: string;
  /**
   * Routes where the floating support launcher stays hidden (supports `*` suffix globs,
   * e.g. `["/embed/*", "/preview/*"]`, or `RegExp`).
   */
  excludePaths?: readonly (string | RegExp)[];
  /** Endpoint that returns `{ token }` (200) or `204` when signed out. Default `"/api/support/token"`. */
  tokenEndpoint?: string | false;
  /** Pass the current user ID or auth state so the token refreshes on sign-in / sign-out. */
  userKey?: string | number | boolean | null;
  /** Custom token fetcher if you do not use `tokenEndpoint`. */
  getIdentityToken?: () => Promise<string | null>;
}

function matchesPath(pathname: string, pattern: string | RegExp): boolean {
  if (pattern instanceof RegExp) return pattern.test(pathname);
  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -2);
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  }
  return pathname === pattern;
}

/**
 * Drop-in Next.js App Router / Pages Router client component for Kaneo's AI Support Agent.
 * Automatically syncs `pathname`, hides on excluded routes, and fetches signed tokens from
 * `tokenEndpoint` (`GET /api/support/token` by default).
 */
export function QuillsNextSupport({
  pathname,
  excludePaths,
  tokenEndpoint = "/api/support/token",
  userKey,
  getIdentityToken,
  identityKey,
  ...rest
}: QuillsNextSupportProps) {
  const hidden = useMemo(() => {
    if (!pathname || !excludePaths?.length) return false;
    return excludePaths.some((rule) => matchesPath(pathname, rule));
  }, [pathname, excludePaths]);

  const fetchToken = useCallback(async (): Promise<string | null> => {
    if (getIdentityToken) return getIdentityToken();
    if (!tokenEndpoint) return null;
    const res = await fetch(tokenEndpoint, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (res.status === 204 || !res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      token?: unknown;
    } | null;
    return typeof data?.token === "string" ? data.token : null;
  }, [getIdentityToken, tokenEndpoint]);

  return (
    <QuillsSupportAgent
      {...rest}
      pathname={pathname}
      hidden={hidden}
      getIdentityToken={
        tokenEndpoint === false && !getIdentityToken ? undefined : fetchToken
      }
      identityKey={identityKey ?? userKey}
    />
  );
}

/** Albus alias for `QuillsNextSupport`. */
export const AlbusNextSupport = QuillsNextSupport;
export type AlbusNextSupportProps = QuillsNextSupportProps;
