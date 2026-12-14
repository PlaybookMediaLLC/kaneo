import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsGuardrailsPage } from "@/quills/pages/settings-conversations-guardrails/settings-conversations-guardrails-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/guardrails/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsGuardrailsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
