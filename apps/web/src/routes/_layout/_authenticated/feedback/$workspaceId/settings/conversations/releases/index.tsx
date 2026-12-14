import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsReleasesPage } from "@/quills/pages/settings-conversations-releases/settings-conversations-releases-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/releases/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsReleasesPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
