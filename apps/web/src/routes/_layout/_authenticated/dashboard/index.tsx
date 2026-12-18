import { createFileRoute, redirect } from "@tanstack/react-router";
import { getPendingInvitations } from "@/fetchers/invitation/get-pending-invitations";
import getWorkspaces from "@/fetchers/workspace/get-workspaces";
import { authClient } from "@/lib/auth-client";
import { handleUnauthorized, isUnauthorizedError } from "@/lib/http-error";
import { resolveDashboardLanding } from "@/quills/team/resolve-dashboard-landing";
import type Workspace from "@/types/workspace";

async function resolveWorkspaceRedirect(
  workspaces: Workspace[],
  activeWorkspaceId: string | null | undefined,
  userId: string | undefined,
) {
  const matched =
    activeWorkspaceId && workspaces.some((ws) => ws.id === activeWorkspaceId);
  const workspaceId = matched ? activeWorkspaceId : workspaces[0].id;
  if (!matched) {
    await Promise.resolve(
      authClient.organization.setActive({ organizationId: workspaceId }),
    ).catch(() => undefined);
  }
  const feedbackLanding = await resolveDashboardLanding(userId, workspaceId);
  return (
    feedbackLanding ?? {
      to: "/dashboard/workspace/$workspaceId" as const,
      params: { workspaceId },
    }
  );
}

export const Route = createFileRoute("/_layout/_authenticated/dashboard/")({
  beforeLoad: async () => {
    let workspaces: Workspace[];
    let invitations: Awaited<ReturnType<typeof getPendingInvitations>>;
    let session: Awaited<ReturnType<typeof authClient.getSession>>;
    try {
      [workspaces, invitations, session] = await Promise.all([
        getWorkspaces(),
        getPendingInvitations(),
        authClient.getSession(),
      ]);
    } catch (error) {
      if (isUnauthorizedError(error)) {
        handleUnauthorized();
        return;
      }
      throw error;
    }

    if (invitations && invitations.length > 0 && !workspaces.length) {
      throw redirect({ to: "/invitations" });
    }

    if (workspaces && workspaces.length > 0) {
      let target: Awaited<ReturnType<typeof resolveWorkspaceRedirect>>;
      try {
        target = await resolveWorkspaceRedirect(
          workspaces,
          session?.data?.session?.activeOrganizationId,
          session?.data?.user?.id,
        );
      } catch (error) {
        if (isUnauthorizedError(error)) {
          handleUnauthorized();
          return;
        }
        throw error;
      }
      throw redirect(target);
    }
    throw redirect({ to: "/onboarding" });
  },
});
