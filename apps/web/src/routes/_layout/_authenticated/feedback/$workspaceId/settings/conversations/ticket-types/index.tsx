import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsTicketTypesPage } from "@/quills/pages/settings-ticket-types/settings-ticket-types-page";

const searchSchema = z.object({});

export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/settings/conversations/ticket-types/",
)({ validateSearch: searchSchema, component: RouteComponent });

function RouteComponent() {
  const params = Route.useParams();
  return (
    <SettingsTicketTypesPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={params}
      search={Route.useSearch()}
    />
  );
}
