import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamHelpCenterArticlePage } from "@/quills/pages/team-help-center-article/team-help-center-article-page";
const searchSchema = z.object({
  categoryId: z.string().optional(),
  tab: z.string().optional(),
  locale: z.string().optional(),
});
export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/help-center/$articleId/",
)({ validateSearch: searchSchema, component: RouteComponent });
function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamHelpCenterArticlePage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
