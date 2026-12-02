import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../openapi";
import { portalInvites } from "../../database/quills/schema/portal-invites";
import { hashToken } from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";
import { requirePortalEnabled } from "./gate";

// The invitee's side of a portal invite (decision D1). The signed-in Kaneo account must hold the
// invited address, verified. Accepting creates the account's customer profile here (the
// customer_membership trigger accepts that link for the account the entry point vouched for) and
// never touches workspace membership. A failure rolls the profile back with the request.

const accept = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "post",
  path: "/portal/invites/{inviteId}/accept",
  operationId: "acceptQuillsPortalInvite",
  summary: "Accept a portal invite",
  description:
    "Accepts a pending portal invite for the signed-in caller, which admits them to a private portal. The caller authenticates with their session cookie and sends the token from the invite link's fragment; the account must have the invited email address, verified. Creates the caller's customer profile when missing; never makes the caller a workspace member. Accepting again with the same account returns alreadyAccepted without a token check. An unknown or canceled token answers 404 so it reveals nothing about the invite. Records a `portal.invite_accepted` event on first acceptance. Limited to 20 attempts per client IP and workspace per 10 minutes.",
  action: "update",
  rateLimit: { limit: 20, windowSeconds: 600 },
  params: z.object({
    inviteId: flexibleToTypeIdSchema("invite").openapi({
      description: "The invite ID from the invite link",
      example: "invite_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  body: z.object({
    token: z.string().min(20).max(200).openapi({
      description:
        "The token from the invite link's #token= fragment. Any of the invite's newest 20 links works.",
      example: "q8Zt3nV1xW0bR7kL2mP9sD4fG6hJ5cY1aE8uI3oN2tQ",
    }),
  }),
  response: z.object({
    accepted: z.boolean().openapi({
      description: "Always true on success",
      example: true,
    }),
    alreadyAccepted: z.boolean().openapi({
      description:
        "Whether this account had already accepted the invite, so nothing changed",
      example: false,
    }),
  }),
  responseDescription: "The invite is accepted",
  errors: {
    403: "The account's email is not the invited address, or it is not verified",
    404: "No invite with this ID and token, or the portal is off",
    409: "The invite is no longer pending or has expired",
  },
  event: ({ params }, result) =>
    !result.alreadyAccepted && {
      type: "portal.invite_accepted",
      entityType: "portal_invite",
      entityId: params.inviteId,
    },
  handler: async ({ db, caller, params, body }) => {
    await requirePortalEnabled(db);
    const account = caller.account!;
    const email = account.email.toLowerCase();
    const [invite] = await db
      .select({
        email: portalInvites.email,
        status: portalInvites.status,
        tokenHashes: portalInvites.tokenHashes,
        expiresAt: portalInvites.expiresAt,
      })
      .from(portalInvites)
      .where(eq(portalInvites.id, params.inviteId))
      .for("update");
    if (!invite) throw new HTTPException(404, { message: "Invite not found" });
    // A repeat visit by the account that accepted needs no token: the invite grants nothing new.
    if (invite.status === "accepted" && invite.email === email)
      return { accepted: true, alreadyAccepted: true };
    // An unknown token reveals nothing about the invite. Cancel clears the tokens, so it lands here.
    if (!invite.tokenHashes.includes(hashToken(body.token)))
      throw new HTTPException(404, { message: "Invite not found" });
    if (invite.email !== email)
      throw new HTTPException(403, {
        message: "This invite is for a different email address",
      });
    // An unverified account could be someone who registered the address first.
    if (!account.emailVerified)
      throw new HTTPException(403, {
        message: "Verify your email address, then accept the invite",
      });
    if (invite.status !== "pending" || invite.expiresAt <= new Date())
      throw new HTTPException(409, {
        message: "This invite has expired",
      });
    await db
      .update(portalInvites)
      .set({ status: "accepted", acceptedAt: new Date(), tokenHashes: [] })
      .where(
        and(
          eq(portalInvites.id, params.inviteId),
          eq(portalInvites.status, "pending"),
        ),
      );
    return { accepted: true, alreadyAccepted: false };
  },
});

export default apiRouter().openapi(...accept);
