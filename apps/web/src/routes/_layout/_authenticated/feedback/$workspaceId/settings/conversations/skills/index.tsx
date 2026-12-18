import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsSkillsPage } from "@/quills/pages/settings-conversations-skills/settings-conversations-skills-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/skills/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsSkillsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
