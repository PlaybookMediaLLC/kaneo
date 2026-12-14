import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamQaMonitorsPage } from "@/quills/pages/team-qa-monitors/team-qa-monitors-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/qa-monitors/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamQaMonitorsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
