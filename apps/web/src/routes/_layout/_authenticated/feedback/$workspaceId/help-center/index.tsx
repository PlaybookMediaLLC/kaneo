import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamHelpCenterPage } from "@/quills/pages/team-help-center/team-help-center-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/help-center/",
)({ validateSearch: searchSchema, component: RouteComponent });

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
