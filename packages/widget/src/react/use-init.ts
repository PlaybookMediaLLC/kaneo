import { useEffect, useRef } from "react";
import Quills from "../index.js";
import type { InitOptions, Identity } from "../types.js";

export interface UseQuillsInitOptions extends Omit<InitOptions, "identity"> {
  identity?: Identity;
  /** Skip init while `false`. Flipping to `true` later inits on that render. */
  shouldInitialize?: boolean;
  /** Defer init by N milliseconds after mount (for perf). */
  initializeDelay?: number;
  /** Extra non-PII context keys forwarded via `Quills.metadata(...)`. */
  metadata?: Record<string, string | null>;
  /** Current SPA pathname forwarded via `Quills.setPageContext(...)`. */
  pathname?: string;
  /** Hide the floating launcher & close the panel when true (e.g. on `/embed/*` routes). */
  hidden?: boolean;
}

/**
 * Boots the Quills widget when the host component mounts, and tears it
 * down on unmount. Identity changes (by structural equality via JSON key) fire
 * a follow-up `identify` call, and `theme`, `locale`, `tracking`, `metadata`,
 * `pathname`, and `hidden` sync live without remounting.
 */
export function useQuillsInit(options: UseQuillsInitOptions): void {
  const {
    identity,
    shouldInitialize,
    initializeDelay,
    instanceUrl,
    workspace,
    product,
    baseUrl,
    mode,
    initialView,
    tabs,
    container,
    allowedBoards,
    changelogCategories,
    theme,
    locale,
    tracking,
    metadata,
    pathname,
    hidden,
  } = options;
  const shouldInit = shouldInitialize !== false;
  const allowedBoardsKey =
    allowedBoards === undefined ? null : JSON.stringify(allowedBoards);
  const changelogCategoriesKey =
    changelogCategories === undefined
      ? null
      : JSON.stringify(changelogCategories);
  const tabsKey = tabs === undefined ? null : JSON.stringify(tabs);
  const metadataKey = metadata === undefined ? null : JSON.stringify(metadata);
  const startedRef = useRef(false);
  const appliedIdentity = useRef<string | null>(null);
  const appliedTheme = useRef(theme);
  const appliedLocale = useRef(locale);
  const appliedTracking = useRef(tracking);

  const optsRef = useRef(options);
  useEffect(() => {
    optsRef.current = options;
  });

  useEffect(() => {
    if (!shouldInit) return;

    let cancelled = false;
    let started = false;

    const start = () => {
      if (cancelled) return;
      const latest = optsRef.current;
      const {
        shouldInitialize: _s,
        initializeDelay: _d,
        metadata: initMeta,
        pathname: initPath,
        hidden: initHidden,
        ...init
      } = latest;
      // Signed-in hosts pass short-lived JWTs (e.g. 10-15 min TTL). Default to
      // idle preload when an identity is supplied so the iframe exchanges the
      // token for a session before the JWT expires on an idle tab.
      const resolvedInit =
        init.preload === undefined && latest.identity !== undefined
          ? { ...init, preload: "idle" as const }
          : init;
      Quills.init(resolvedInit);
      started = true;
      startedRef.current = true;
      appliedIdentity.current =
        latest.identity === undefined ? null : JSON.stringify(latest.identity);
      appliedTheme.current = latest.theme;
      appliedLocale.current = latest.locale;
      appliedTracking.current = latest.tracking;
      if (initMeta) Quills.metadata(initMeta);
      if (initPath) Quills.setPageContext({ pathname: initPath });
      if (initHidden) Quills.hideLauncher();
    };

    if (initializeDelay && initializeDelay > 0) {
      const id = setTimeout(start, initializeDelay);
      return () => {
        cancelled = true;
        clearTimeout(id);
        startedRef.current = false;
        if (started) Quills.destroy();
      };
    }
    start();
    return () => {
      startedRef.current = false;
      if (started) Quills.destroy();
    };
  }, [
    instanceUrl,
    workspace,
    product,
    baseUrl,
    mode,
    initialView,
    tabsKey,
    container,
    allowedBoardsKey,
    changelogCategoriesKey,
    shouldInit,
    initializeDelay,
  ]);

  const identityKey = identity === undefined ? null : JSON.stringify(identity);

  useEffect(() => {
    if (
      !shouldInit ||
      !startedRef.current ||
      identityKey === appliedIdentity.current
    )
      return;
    const prevIdentity = appliedIdentity.current;
    appliedIdentity.current = identityKey;
    if (identityKey === null && prevIdentity !== null) {
      // Revoke the server bearer session and scrub iframe state on sign-out.
      void Quills.logout();
      return;
    }
    void Quills.identify(optsRef.current.identity);
  }, [identityKey, shouldInit]);

  useEffect(() => {
    if (!shouldInit || !startedRef.current || theme === appliedTheme.current)
      return;
    appliedTheme.current = theme;
    if (theme !== undefined) Quills.setTheme(theme);
  }, [theme, shouldInit]);

  useEffect(() => {
    if (!shouldInit || !startedRef.current || locale === appliedLocale.current)
      return;
    appliedLocale.current = locale;
    if (locale !== undefined) Quills.setLocale(locale);
  }, [locale, shouldInit]);

  useEffect(() => {
    if (
      !shouldInit ||
      !startedRef.current ||
      tracking === appliedTracking.current
    )
      return;
    appliedTracking.current = tracking;
    if (tracking !== undefined) Quills.tracking(tracking);
  }, [tracking, shouldInit]);

  useEffect(() => {
    if (!shouldInit || !startedRef.current || !metadataKey) return;
    const latest = optsRef.current.metadata;
    if (latest) Quills.metadata(latest);
  }, [metadataKey, shouldInit]);

  useEffect(() => {
    if (!shouldInit || !startedRef.current || pathname === undefined) return;
    Quills.setPageContext({ pathname });
  }, [pathname, shouldInit]);

  useEffect(() => {
    if (!shouldInit || !startedRef.current || hidden === undefined) return;
    if (hidden) {
      Quills.close();
      Quills.hideLauncher();
    } else {
      Quills.showLauncher();
    }
  }, [hidden, shouldInit]);
}
