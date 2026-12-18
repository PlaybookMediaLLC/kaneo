import { composeSearchFields } from "@/quills/pages/team-conversations/compose-link";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TeamConversationsPage } from "@/quills/pages/team-conversations/team-conversations-page";
const searchSchema = z.object({
  ...composeSearchFields,
  status: z.string().max(20).optional(),
  productId: z.string().max(80).optional(),
  savedView: z.string().max(200).optional(),
  channel: z.string().max(32).optional(),
  // The router reads "?q=42" as a number and "?new=true" as true.
  q: z
    .union([z.string().max(200), z.number()])
    .optional()
    .catch(undefined),
  new: z.boolean().optional().catch(undefined),
  next: z.boolean().optional().catch(undefined),
});
export const Route = createFileRoute(
  "/_layout/_authenticated/feedback/$workspaceId/conversations/unassigned/",
)({ validateSearch: searchSchema, component: RouteComponent });
function RouteComponent() {
  const params = Route.useParams();
  return (
    <TeamConversationsPage
      workspaceId={"workspaceId" in params ? String(params.workspaceId) : ""}
      params={{ ...params, view: "unassigned" }}
      search={Route.useSearch()}
    />
  );
}
