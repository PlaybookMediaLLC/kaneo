import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamStatusPage } from "@/quills/pages/team-status-page/team-status-page";

const searchSchema = z.object({ new: z.boolean().optional().catch(undefined) });

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/status-page/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamStatusPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
