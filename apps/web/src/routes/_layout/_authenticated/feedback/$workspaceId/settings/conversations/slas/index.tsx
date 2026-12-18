import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsSlasPage } from "@/quills/pages/settings-conversations-slas/settings-conversations-slas-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/slas/",
)({
  validateSearch: searchSchema,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsSlasPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
