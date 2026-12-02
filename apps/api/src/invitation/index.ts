import { apiRouter, createRoute, jsonResponse } from "../openapi";
import getInvitationDetailsController from "./controllers/get-invitation-details";
import getUserPendingInvitations from "./controllers/get-user-pending-invitations";
import {
  invitationDetailsSchema,
  pendingInvitationListSchema,
} from "./response";
import { invitationParam } from "./schema";

const getPendingRoute = createRoute({
  method: "get",
  operationId: "getUserPendingInvitations",
  path: "/pending",
  tags: ["Invitations"],
  summary: "List pending invitations",
  description:
    "Lists the pending, unexpired invitations sent to the current user's email address, oldest first. Invitations to archived workspaces are left out. Returns an empty list until the user's email is verified. The list is not paginated.",
  responses: {
    200: jsonResponse(
      "List of pending invitations",
      pendingInvitationListSchema,
    ),
  },
});

const getInvitationRoute = createRoute({
  method: "get",
  operationId: "getInvitationDetails",
  path: "/{id}",
  tags: ["Invitations"],
  summary: "Get invitation details",
  description:
    "Looks up an invitation by ID for any signed-in user, for example to show the accept screen of an invitation link. Always 200 -- an unusable invitation is reported with `valid: false` and a reason rather than an error status. An invitation to an archived workspace is reported as not found.",
  request: { params: invitationParam },
  responses: {
    200: jsonResponse("Invitation details", invitationDetailsSchema),
  },
});

const invitation = apiRouter()
  .openapi(getPendingRoute, async (c) => {
    const user = c.get("user");
    if (!user?.emailVerified) {
      return c.json([], 200);
    }
    return c.json(await getUserPendingInvitations(c.get("userEmail")), 200);
  })
  .openapi(getInvitationRoute, async (c) =>
    c.json(await getInvitationDetailsController(c.req.valid("param").id), 200),
  );

export default invitation;
