import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsWorkflowsPage } from "@/quills/pages/settings-conversations-workflows/settings-conversations-workflows-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/workflows/",
)({
  validateSearch: searchSchema,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsWorkflowsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
