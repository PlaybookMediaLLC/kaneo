import { z } from "../openapi";

export const invitationParam = z.object({
  id: z.string().openapi({
    description: "ID of the invitation, as found in the invitation link.",
    example: "mjblnmjeznypc1wu03lscipk",
  }),
});
