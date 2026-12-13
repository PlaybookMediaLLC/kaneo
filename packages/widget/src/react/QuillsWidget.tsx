import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuillsEvent } from "./use-event.js";
import { useQuillsInit, type UseQuillsInitOptions } from "./use-init.js";
import type { EventMap, Identity } from "../types.js";

export interface QuillsWidgetProps extends Omit<
  UseQuillsInitOptions,
  "container"
> {
  /** Render inline inside a `<div>` owned by this component instead of floating. */
  inline?: boolean;
  /** CSS class for the inline container `<div>`. */
  className?: string;
  /** Inline styles for the inline container `<div>` (defaults to minHeight 560px). */
  style?: CSSProperties;
  /**
   * Optional async token provider (e.g. fetching `/api/support/token`). Re-runs whenever
   * `identityKey` changes. Ignored if an explicit `identity` prop is passed.
   */
  getIdentityToken?: () => Promise<string | null>;
  /** Change this value (e.g. `user?.id`) to re-fetch `getIdentityToken`. */
  identityKey?: string | number | boolean | null;
  onReady?: () => void;
  onUnreadChange?: (count: number) => void;
  onConversationStarted?: (payload: EventMap["conversation:started"]) => void;
  onMessageSent?: (payload: EventMap["message:sent"]) => void;
  onAgentHandoff?: (payload: EventMap["agent:handoff"]) => void;
}

/**
 * Declarative React component for Kaneo's Quills widget (floating or inline).
 * Safe under SSR and React 18 / 19 StrictMode.
 */
export function QuillsWidget(props: QuillsWidgetProps) {
  const {
    inline = false,
    className,
    style,
    getIdentityToken,
    identityKey,
    identity: explicitIdentity,
    onReady,
    onUnreadChange,
    onConversationStarted,
    onMessageSent,
    onAgentHandoff,
    shouldInitialize,
    ...rest
  } = props;

  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const [fetchedIdentity, setFetchedIdentity] = useState<Identity | undefined>(
    undefined,
  );
  const [refreshNonce, setRefreshNonce] = useState(0);
  const retriedRef = useRef(false);

  useEffect(() => {
    retriedRef.current = false;
  }, [explicitIdentity, getIdentityToken, identityKey]);

  useEffect(() => {
    if (explicitIdentity !== undefined || !getIdentityToken) return;
    let cancelled = false;
    void getIdentityToken()
      .then((token) => {
        if (!cancelled) {
          setFetchedIdentity(token ? { ssoToken: token } : undefined);
        }
      })
      .catch(() => {
        if (!cancelled) setFetchedIdentity(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [explicitIdentity, getIdentityToken, identityKey, refreshNonce]);

  const effectivePreload =
    rest.preload ??
    (explicitIdentity !== undefined || getIdentityToken !== undefined
      ? "idle"
      : undefined);

  useQuillsInit({
    ...rest,
    preload: effectivePreload,
    identity: explicitIdentity ?? fetchedIdentity,
    container: inline ? (containerEl ?? undefined) : undefined,
    shouldInitialize:
      shouldInitialize !== false && (!inline || containerEl !== null),
  });

  useQuillsEvent("identify", (result) => {
    if (result.success) {
      retriedRef.current = false;
      return;
    }
    if (
      !result.anonymous &&
      explicitIdentity === undefined &&
      getIdentityToken &&
      !retriedRef.current
    ) {
      retriedRef.current = true;
      setRefreshNonce((n) => n + 1);
    }
  });
  useQuillsEvent("ready", () => onReady?.());
  useQuillsEvent("unread", ({ count }) => onUnreadChange?.(count));
  useQuillsEvent("conversation:started", (p) => onConversationStarted?.(p));
  useQuillsEvent("message:sent", (p) => onMessageSent?.(p));
  useQuillsEvent("agent:handoff", (p) => onAgentHandoff?.(p));

  if (!inline) return null;
  return (
    <div
      ref={setContainerEl}
      className={className}
      style={{ minHeight: 560, width: "100%", ...style }}
    />
  );
}

/**
 * Support-agent-first React component: narrows visible tabs to support surfaces
 * (`messages` and `help`, strictly respecting workspace settings) and opens directly to AI chat.
 */
export function QuillsSupportAgent(props: QuillsWidgetProps) {
  return <QuillsWidget mode="support" initialView="chat" {...props} />;
}

/** Albus alias for `QuillsWidget`. */
export const AlbusWidget = QuillsWidget;

/** Albus alias for `QuillsSupportAgent`. */
export const AlbusSupportAgent = QuillsSupportAgent;
