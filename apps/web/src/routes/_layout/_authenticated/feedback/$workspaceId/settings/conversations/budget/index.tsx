import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsConversationsBudgetPage } from "@/quills/pages/settings-conversations-budget/settings-conversations-budget-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/budget/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsConversationsBudgetPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
