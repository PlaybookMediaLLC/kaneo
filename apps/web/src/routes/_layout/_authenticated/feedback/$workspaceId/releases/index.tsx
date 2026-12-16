import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamReleasesPage } from "@/quills/pages/team-releases/team-releases-page";
const searchSchema = z.object({ new: z.boolean().optional().catch(undefined) });
export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/releases/",
)({ validateSearch: searchSchema, component: RouteComponent });
function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamReleasesPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
