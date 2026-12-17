import { workspaceStatusQueryKey } from "@/hooks/queries/workspace/use-workspace-archived";
import { windowId } from "@kaneo/libs";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { getApiUrl } from "@/fetchers/get-api-url";
import {
  evictInaccessibleWorkspaceCache,
  evictWorkspaceCache,
} from "@/lib/evict-workspace-cache";
import { authClient } from "@/lib/auth-client";
import { reconcileProjectAccess } from "@/lib/reconcile-project-access";
import {
  affectsQuillsLinks,
  matchesQuillsEntityChange,
  matchesShareRevocationEviction,
  needsFullQuillsInvalidation,
} from "@/quills/core/quills-realtime-scope";
import { clearWorkspaceConversationDrafts } from "@/quills/core/thread-draft";

export function getUserWsUrl() {
  const base = getApiUrl("ws");
  const wsBase = base.replace(/^http/, "ws");
  return `${wsBase}/user?windowId=${encodeURIComponent(windowId)}`;
}

// Workspace pages: Kaneo's and the Quills teammate app's (/feedback/{id}).
const workspacePath = /^\/(?:dashboard\/workspace|feedback)\/([^/]+)/;

const MAX_RETRY_DELAY = 30_000;
const BASE_DELAY = 1000;
const WS_PING_INTERVAL_MS = 30_000;
const QUILLS_REFETCH_MS = 300;

/**
 * Maintains a user-scoped WebSocket connection for receiving user-targeted
 * real-time events (e.g. NOTIFICATION_CREATED). Invalidates TanStack Query
 * caches as needed, so no polling is required.
 */
export function useUserWebSocket() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const { data: session } = authClient.useSession();
  const activeWorkspaceRef = useRef(session?.session?.activeOrganizationId);
  activeWorkspaceRef.current = session?.session?.activeOrganizationId;
  useEffect(() => {
    if (!session?.user?.id) return;
    const userId = session.user.id;

    // A previous session's delayed socket events must not control this session.
    let disposed = false;
    const quillsRefetch = new Map<
      string,
      { timer: ReturnType<typeof setTimeout>; entities: Set<string | null> }
    >();
    let hasSyncedAccess = false;
    let userRevoked = false;
    let activeSocket: WebSocket | null = null;
    let retryDelay = BASE_DELAY;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let hasConnected = false;

    function clearPing() {
      if (pingInterval !== null) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
    }

    function refreshOrganizationState() {
      for (const signal of [
        "$listOrg",
        "$activeOrgSignal",
        "$activeMemberRoleSignal",
        "$sessionSignal",
      ])
        authClient.$store.notify(signal);
    }

    // The cookie may hold another tab's newer session, so never sign it out.
    function leaveSession() {
      if (userRevoked) return;
      userRevoked = true;
      clearPing();
      queryClient.clear();
      refreshOrganizationState();
      void navigate({ to: "/auth/sign-in" });
    }

    function checkEndedSession() {
      void authClient
        .getSession()
        .then(({ data, error }) => {
          if (disposed) return;
          if (error && error.status !== 401) throw error;
          if (data?.user.id === userId) connect();
          else leaveSession();
        })
        .catch(() => {
          if (disposed) return;
          const delay = retryDelay;
          retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
          retryTimeout = setTimeout(checkEndedSession, delay);
        });
    }

    function connect() {
      if (disposed) return;
      retryTimeout = null;
      const url = getUserWsUrl();
      const ws = new WebSocket(url);
      activeSocket = ws;

      ws.onopen = () => {
        if (disposed || activeSocket !== ws) return;
        if (hasConnected) {
          void queryClient.invalidateQueries({ queryKey: ["plugins"] });
        }
        hasConnected = true;
        retryDelay = BASE_DELAY;
        clearPing();
        pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, WS_PING_INTERVAL_MS);
      };

      ws.onmessage = (event) => {
        if (disposed || activeSocket !== ws) return;
        try {
          const message = JSON.parse(event.data as string) as {
            type?: string;
            workspaceId?: string;
            workspaceIds?: string[] | null;
            reason?: string;
            entityType?: string;
            eventType?: string;
          };
          if (message.type === "USER_ACCESS_REVOKED") {
            leaveSession();
            return;
          }
          if (
            message.type === "WORKSPACE_ACCESS_SYNC" &&
            Array.isArray(message.workspaceIds) &&
            message.workspaceIds.every((id) => typeof id === "string")
          ) {
            const isReconnect = hasSyncedAccess;
            hasSyncedAccess = true;
            evictInaccessibleWorkspaceCache(queryClient, message.workspaceIds);
            void queryClient.invalidateQueries({
              queryKey: ["workspace-status"],
            });
            for (const workspaceId of message.workspaceIds) {
              reconcileProjectAccess(queryClient, workspaceId, () => !disposed);
              // Only invalidate Quills caches on reconnect so initial page load doesn't double-fetch.
              if (isReconnect) {
                void queryClient.invalidateQueries({
                  queryKey: ["quills", workspaceId, userId],
                });
              }
            }
            refreshOrganizationState();
            const path = pathnameRef.current;
            const current =
              /^\/dashboard\/settings\/(workspace|projects)(\/|$)/.test(path)
                ? activeWorkspaceRef.current
                : path.match(workspacePath)?.[1];
            if (current && !message.workspaceIds.includes(current))
              void navigate({ to: "/dashboard" });
          }
          if (
            message.type === "WORKSPACE_ACCESS_REVOKED" &&
            message.workspaceId
          ) {
            evictWorkspaceCache(queryClient, message.workspaceId);
            refreshOrganizationState();
            const path = pathnameRef.current;
            const current =
              /^\/dashboard\/settings\/(workspace|projects)(\/|$)/.test(path)
                ? activeWorkspaceRef.current
                : path.match(workspacePath)?.[1];
            void queryClient.invalidateQueries({
              queryKey: workspaceStatusQueryKey(message.workspaceId),
            });
            if (
              current === message.workspaceId &&
              (message.reason !== "archived" || !workspacePath.test(path))
            )
              void navigate({ to: "/dashboard" });
          }
          if (message.type === "WORKSPACE_RESTORED" && message.workspaceId) {
            void queryClient.invalidateQueries({
              queryKey: ["admin", "workspaces"],
            });
            void queryClient.invalidateQueries({
              queryKey: workspaceStatusQueryKey(message.workspaceId),
            });
            void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
            refreshOrganizationState();
          }
          if (
            message.type === "PROJECT_ACCESS_CHANGED" &&
            message.workspaceId
          ) {
            const { workspaceId } = message;
            // Project-linked board visibility also changes aggregate lists with no project ID.
            const entities = new Set(["board"]);
            void queryClient.resetQueries({
              queryKey: ["quills", workspaceId, userId],
              predicate: ({ queryKey }) =>
                matchesQuillsEntityChange(
                  queryKey,
                  workspaceId,
                  userId,
                  entities,
                ) ||
                queryKey[4] === "getChangelogEntry" ||
                queryKey[4] === "listChangelog",
            });
            for (const queryKey of [
              ["projects", workspaceId],
              ["assigned-tasks", workspaceId],
              ["search", { workspaceId }],
              ["workspace-activity", workspaceId],
              ["labels", workspaceId],
              ["workspace-users", workspaceId, "project-access"],
              ["notifications"],
            ])
              void queryClient.invalidateQueries({ queryKey });
            reconcileProjectAccess(queryClient, workspaceId, () => !disposed);
          }
          if (
            message.type === "QUILLS_CHANGED" &&
            typeof message.workspaceId === "string"
          ) {
            const workspaceId = message.workspaceId;
            if (message.eventType === "conversation.share_revoked") {
              // Reset clears active observers as well as stale, inactive pages.
              void queryClient.resetQueries({
                predicate: (query) =>
                  matchesShareRevocationEviction(
                    query.queryKey,
                    workspaceId,
                    userId,
                  ),
              });
              clearWorkspaceConversationDrafts(workspaceId, userId);
            }
            const entityType =
              typeof message.entityType === "string"
                ? message.entityType
                : null;
            // A burst of changes refetches once: the first event opens a short window and the
            // others in it join that refetch with their entity scope.
            const pending = quillsRefetch.get(workspaceId);
            if (pending) {
              pending.entities.add(entityType);
            } else {
              const entities = new Set<string | null>([entityType]);
              const timer = setTimeout(() => {
                quillsRefetch.delete(workspaceId);
                if (disposed) return;
                // quills-web keys start with ["quills", workspaceId, userId].
                if (needsFullQuillsInvalidation(entities)) {
                  void queryClient.invalidateQueries({
                    queryKey: ["quills", workspaceId, userId],
                  });
                  void queryClient.invalidateQueries({
                    predicate: (query) =>
                      [
                        "quills-context",
                        "quills-links",
                        "quills-teams",
                        "quills-exports",
                        "quills-jobs",
                      ].includes(String(query.queryKey[0])) &&
                      query.queryKey[1] === userId &&
                      query.queryKey[2] === workspaceId,
                  });
                } else {
                  const includeLinks = affectsQuillsLinks(entities);
                  void queryClient.invalidateQueries({
                    predicate: (query) =>
                      matchesQuillsEntityChange(
                        query.queryKey,
                        workspaceId,
                        userId,
                        entities,
                      ) ||
                      (includeLinks &&
                        ((query.queryKey[0] === "quills-links" &&
                          query.queryKey[1] === userId &&
                          query.queryKey[2] === workspaceId) ||
                          (query.queryKey[0] === "task" &&
                            query.queryKey[1] === "customer-context" &&
                            query.queryKey[2] === workspaceId &&
                            query.queryKey[3] === userId))),
                  });
                }
              }, QUILLS_REFETCH_MS);
              quillsRefetch.set(workspaceId, { timer, entities });
            }
          }
          if (
            message.type === "QUILLS_CUSTOMER_CHANGED" &&
            typeof message.workspaceId === "string"
          ) {
            void queryClient.invalidateQueries({
              queryKey: ["quills", message.workspaceId, userId, "support"],
            });
          }
          if (
            message.type === "WORKSPACE_LABELS_UPDATED" &&
            typeof message.workspaceId === "string" &&
            message.workspaceId
          ) {
            const queryKey = ["labels", message.workspaceId];
            // Calendar pickers share the workspace prefix. Invalidation alone
            // would reuse initial requests started before the label changed.
            void queryClient.resetQueries({
              queryKey,
              predicate: ({ state }) =>
                state.fetchStatus === "fetching" && state.data === undefined,
            });
            void queryClient.invalidateQueries({ queryKey });
          }
          if (message.type === "NOTIFICATION_CREATED") {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
          }
          if (
            message.type === "WORKSPACE_PLUGIN_UPDATED" &&
            message.workspaceId
          ) {
            void queryClient.invalidateQueries({
              queryKey: ["plugins", message.workspaceId],
            });
          }
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = (event) => {
        if (disposed || activeSocket !== ws) return;
        clearPing();
        activeSocket = null;
        // 4001 reaches only the sockets of a session the provider ended.
        if (event?.code === 4001) {
          checkEndedSession();
          return;
        }
        if (event?.code === 1008) leaveSession();
        if (userRevoked) return;

        const delay = retryDelay;
        retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
        retryTimeout = setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      disposed = true;
      for (const entry of quillsRefetch.values()) clearTimeout(entry.timer);
      clearPing();
      if (retryTimeout !== null) {
        clearTimeout(retryTimeout);
      }
      activeSocket?.close();
    };
  }, [session?.user?.id, session?.session?.id, queryClient, navigate]);
}
