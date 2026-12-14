import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsChannelsPage } from "@/quills/pages/settings-conversations-channels/settings-conversations-channels-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/channels/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsChannelsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
