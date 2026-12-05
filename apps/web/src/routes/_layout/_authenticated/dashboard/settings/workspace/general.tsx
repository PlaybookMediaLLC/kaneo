import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceGeneralPage } from "@/components/settings/workspace-general/workspace-general-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/settings/workspace/general",
)({
  validateSearch: (search: Record<string, unknown>) => ({
    workspaceId:
      typeof search.workspaceId === "string" && search.workspaceId.trim()
        ? search.workspaceId.trim()
        : undefined,
  }),
  component: GeneralWorkspaceRoute,
});

function GeneralWorkspaceRoute() {
  const { workspaceId } = Route.useSearch();
  return <WorkspaceGeneralPage requestedWorkspaceId={workspaceId} />;
}
