import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import getIdToken from "./controllers/get-id-token";
import { idTokenSchema } from "./response";

const getIdTokenRoute = createRoute({
  middleware: [requireUserSession] as const,
  method: "get",
  operationId: "getOAuthIdToken",
  path: "/id-token",
  tags: ["Authentication"],
  summary: "Get OAuth id token",
  description:
    "Returns the stored id_token of the current user's linked custom OAuth/OIDC account, for example to pass as `id_token_hint` to the provider's logout URL when signing out. Returns null when the user has no linked custom OAuth account. Requires a browser cookie session. API keys and bearer tokens are rejected.",
  responses: {
    200: jsonResponse("The id_token if available", idTokenSchema),
    401: errorResponse("Not signed in"),
    403: errorResponse(
      "A browser cookie session is required. API keys return `SESSION_REQUIRED`.",
    ),
  },
});

const oauth = apiRouter().openapi(getIdTokenRoute, async (c) => {
  if (/^Bearer\b/i.test(c.req.header("authorization") ?? "")) {
    throw new HTTPException(403, {
      message: "A browser cookie session is required",
    });
  }
  return c.json(await getIdToken(c.get("userId")), 200);
});

export default oauth;
