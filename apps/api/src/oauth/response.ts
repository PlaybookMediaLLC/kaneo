import { z } from "../openapi";

export const idTokenSchema = z
  .object({
    idToken: z.string().nullable().openapi({
      description:
        "The id_token the custom OAuth/OIDC provider issued, as stored on the user's linked account. It is returned as stored and may have expired. Null when the user has no linked custom OAuth account or no id_token was stored.",
      example: "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJleGFtcGxlIn0.c2lnbmF0dXJl",
    }),
  })
  .openapi("OAuthIdToken", {
    description:
      "The id_token of the current user's linked custom OAuth/OIDC account.",
  });
