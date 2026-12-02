import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

function readFallbackWorkspaceId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    new URLSearchParams(window.location.search).get("workspaceId")?.trim() ||
    undefined
  );
}

function invalidateSwitchedWorkspace(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
) {
  queryClient.invalidateQueries({ queryKey: ["active-organization"] });
  queryClient.invalidateQueries({ queryKey: ["workspace-user", "active"] });
  queryClient.invalidateQueries({
    queryKey: ["workspace", "full", workspaceId],
  });
  queryClient.invalidateQueries({
    queryKey: ["workspace-ownership-transfer", workspaceId],
  });
}

/**
 * Switches the active workspace when arriving from an ownership-transfer
 * deep link (`/dashboard/settings/workspace/general?workspaceId=<id>`).
 */
export function useWorkspaceDeepLink(
  activeWorkspaceId: string | undefined,
  requestedWorkspaceIdProp?: string,
) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const attemptedRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestedWorkspaceId =
    requestedWorkspaceIdProp?.trim() || readFallbackWorkspaceId();

  useEffect(() => {
    if (
      !requestedWorkspaceId ||
      activeWorkspaceId === undefined ||
      requestedWorkspaceId === activeWorkspaceId ||
      attemptedRef.current === requestedWorkspaceId
    ) {
      return;
    }
    attemptedRef.current = requestedWorkspaceId;
    const seq = ++requestSeqRef.current;
    const fallbackError = t(
      "settings:workspaceSettings.transfer.switchWorkspaceError",
      { defaultValue: "Could not switch to the requested workspace." },
    );
    void authClient.organization
      .setActive({ organizationId: requestedWorkspaceId })
      .then((result) => {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        if (result.error) {
          toast.error(result.error.message || fallbackError);
          return;
        }
        invalidateSwitchedWorkspace(queryClient, requestedWorkspaceId);
      })
      .catch((error) => {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        console.error("Failed to switch workspace from deep link:", error);
        toast.error(error instanceof Error ? error.message : fallbackError);
      });
  }, [activeWorkspaceId, queryClient, requestedWorkspaceId, t]);
}
