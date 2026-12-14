import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsConnectorsPage } from "@/quills/pages/settings-conversations-connectors/settings-conversations-connectors-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/connectors/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsConnectorsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
