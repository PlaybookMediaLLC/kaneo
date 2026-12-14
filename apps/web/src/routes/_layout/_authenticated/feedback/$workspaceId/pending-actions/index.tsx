import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamPendingActionsPage } from "@/quills/pages/team-pending-actions/team-pending-actions-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/pending-actions/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamPendingActionsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
