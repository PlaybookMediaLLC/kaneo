import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsAiKnowledgePage } from "@/quills/pages/settings-ai-knowledge/settings-ai-knowledge-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/ai/knowledge/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsAiKnowledgePage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
