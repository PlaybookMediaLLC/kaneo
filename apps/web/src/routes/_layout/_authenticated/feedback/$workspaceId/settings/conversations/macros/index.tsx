import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsMacrosPage } from "@/quills/pages/settings-conversations-macros/settings-conversations-macros-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/macros/",
)({
  validateSearch: searchSchema,
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsMacrosPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
