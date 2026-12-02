import { HTTPException } from "hono/http-exception";
import { auth } from "../auth";
import { apiRouter, createRoute, errorResponse } from "../openapi";
import { inheritSsoSessionId } from "./sso-session";

// The desktop app signs in through the system browser with the device flow, which returns a
// bearer token. Its web view needs the session cookie instead, so this route sets the cookie
// for that session. Only the Authorization header counts: a cookie session never mints a cookie.
const createDesktopSessionRoute = createRoute({
  method: "post",
  operationId: "createDesktopSession",
  path: "/session",
  tags: ["Desktop"],
  summary: "Create the desktop session cookie",
  description:
    "Sets the session cookie for the session behind a device-flow access token, so the desktop app's web view is signed in. Send the token as `Authorization: Bearer <token>`. Cookies and API keys on the request are ignored. When the user has a live single sign-on session, the desktop session takes over its identity provider session ID, so a back-channel logout from the provider also ends the desktop session. The response has no body.",
  security: [],
  responses: {
    204: {
      description:
        "The session cookie is set with `Set-Cookie` headers; there is no body",
    },
    401: errorResponse(
      "The `Authorization` header is missing or is not a bearer token, or the bearer token is not a valid session",
    ),
  },
});

const desktop = apiRouter().openapi(createDesktopSessionRoute, async (c) => {
  const authorization = c.req.header("authorization");
  if (!authorization || !/^bearer\s+\S+$/i.test(authorization))
    throw new HTTPException(401, { message: "A bearer token is required" });
  const headers = new Headers({ authorization });
  const session = await auth.api.getSession({ headers });
  if (!session)
    throw new HTTPException(401, { message: "The bearer token is not valid" });
  await inheritSsoSessionId(session.session.id, session.user.id);
  const { token } = await auth.api.generateOneTimeToken({ headers });
  const { headers: result } = await auth.api.verifyOneTimeToken({
    body: { token },
    returnHeaders: true,
  });
  for (const cookie of result.getSetCookie())
    c.header("Set-Cookie", cookie, { append: true });
  return c.body(null, 204);
});

export default desktop;
