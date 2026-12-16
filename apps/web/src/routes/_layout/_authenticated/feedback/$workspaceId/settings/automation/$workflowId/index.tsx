import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsAutomationRulePage } from "@/quills/pages/settings-automation-rule/settings-automation-rule-page";
const searchSchema = z.object({});
export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/automation/$workflowId/",
)({ validateSearch: searchSchema, component: RouteComponent });
function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsAutomationRulePage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
