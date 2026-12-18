import { createFileRoute } from "@tanstack/react-router";
import { helpCenterSearchSchema } from "@/quills/pages/team-help-center/help-center-search";
import { TeamHelpCenterPage } from "@/quills/pages/team-help-center/team-help-center-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/help-center/",
)({ validateSearch: helpCenterSearchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamHelpCenterPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
