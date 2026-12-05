import { useCallback } from "react";
import Quills from "../index.js";
import { useQuillsState } from "./use-state.js";

/**
 * Ergonomic React hook for opening and observing Kaneo's AI Support Agent.
 */
export function useQuillsSupport() {
  const state = useQuillsState();
  const openChat = useCallback(() => Quills.open({ view: "chat" }), []);
  const openMessages = useCallback(
    (body?: string) => Quills.open({ view: "messages", ...(body && { body }) }),
    [],
  );
  const openConversation = useCallback(
    (conversationId: string) => Quills.open({ conversationId }),
    [],
  );
  const openHelp = useCallback(
    (query?: string) => Quills.open({ view: "help", ...(query && { query }) }),
    [],
  );
  const close = useCallback(() => Quills.close(), []);
  const toggle = useCallback(() => Quills.toggle(), []);
  const setMetadata = useCallback(
    (patch: Record<string, string | null>) => Quills.metadata(patch),
    [],
  );
  const setPageContext = useCallback(
    (ctx: { pathname?: string; url?: string } | null) =>
      Quills.setPageContext(ctx),
    [],
  );

  return {
    openChat,
    openMessages,
    openConversation,
    openHelp,
    close,
    toggle,
    setMetadata,
    setPageContext,
    isOpen: state.open,
    unreadCount: state.unreadCount,
    identified: state.identified,
    user: state.user,
    initialized: state.initialized,
  };
}
