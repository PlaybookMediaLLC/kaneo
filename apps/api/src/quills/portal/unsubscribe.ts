import { apiRouter, z } from "../../openapi";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  liveToken,
  spendToken,
  UNSUBSCRIBE_ACTIONS,
  unsubscribePageUrl,
} from "./unsubscribe-token";

// Emailed unsubscribe links (public, the token is the only credential). These routes do not
// depend on the portal switch: teammates receive the same mail, and an unsubscribe link must keep
// working. A token that is unknown, spent, expired or malformed changes nothing.

const token = z.string().min(20).max(200).openapi({
  description:
    "The token from the emailed unsubscribe link. Valid for 30 days and works once.",
  example: "q8Zt3nV1xW0bR7kL2mP9sD4fG6hJ5cY1aE8uI3oN2tQ",
});
const action = z.enum(UNSUBSCRIBE_ACTIONS).nullable().openapi({
  description:
    "What the token turns off. unsubscribe_post: unfollows one post. unsubscribe_all: mutes all mail to the recipient. unsubscribe_changelog: ends the changelog subscription. unsubscribe_status: ends the status page subscription. unsubscribe_shipped: turns off the shipped-feedback mail. unsubscribe_digest: turns off the weekly digest mail. Null when the token is unknown, spent, expired or malformed.",
  example: "unsubscribe_post",
});
const postTitle = z.string().nullable().openapi({
  description:
    "The title of the post that an unsubscribe_post token names. Null for other actions and unknown tokens.",
  example: "Export boards to CSV",
});
const outcome = z.object({
  processed: z.boolean().openapi({
    description:
      "Whether the token was live and its action was applied. False changes nothing.",
    example: true,
  }),
  action,
  postTitle,
});
const personal = {
  none: "The recipient's own subscription; the spent token row records the change.",
};

async function unsubscribe(db: Database, raw: string) {
  const row = await liveToken(db, raw, true);
  if (!row) return { processed: false, action: null, postTitle: null };
  await spendToken(db, row);
  return { processed: true, action: row.action, postTitle: row.postTitle };
}

const preview = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/unsubscribe",
  operationId: "previewQuillsUnsubscribeToken",
  summary: "Show what an unsubscribe link would do",
  description:
    "Returns what a live unsubscribe token would turn off. Needs no credential: the token is the only one. Never writes and never spends the token, so a mail scanner that opens the link changes nothing. A browser that opens it gets a 303 to the portal's unsubscribe page, which asks before it unsubscribes. Works while the portal is off.",
  action: "read",
  query: z.object({ token }),
  // Some mail apps open the List-Unsubscribe URL in a browser instead of sending the POST.
  browserPage: ({ workspace, query }) =>
    unsubscribePageUrl(workspace, query.token),
  response: z.object({
    valid: z.boolean().openapi({
      description: "Whether the token is unused, unexpired and known",
      example: true,
    }),
    action,
    postTitle,
  }),
  responseDescription: "The action of a live token, or valid false",
  handler: async ({ db, query }) => {
    const row = await liveToken(db, query.token);
    return {
      valid: Boolean(row),
      action: row?.action ?? null,
      postTitle: row?.postTitle ?? null,
    };
  },
});

const oneClick = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/unsubscribe",
  operationId: "createQuillsUnsubscribe",
  summary: "One-click unsubscribe (RFC 8058)",
  description:
    "Applies an unsubscribe token's action and spends the token. This is the POST a mail provider sends to the List-Unsubscribe URL with the form body List-Unsubscribe=One-Click. Needs no credential; the body is not read: the token in the URL is the credential. Answers 200 for every well-formed token; an unknown, spent or expired token changes nothing. Every action is idempotent. Works while the portal is off. Records no event.",
  action: "update",
  query: z.object({ token }),
  response: outcome,
  responseDescription: "Whether the token did something",
  event: personal,
  handler: ({ db, query }) => unsubscribe(db, query.token),
});

const confirm = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/unsubscribe/confirm",
  operationId: "processQuillsUnsubscribeToken",
  summary: "Confirm an unsubscribe link",
  description:
    "Applies an unsubscribe token's action and spends the token, for the portal's confirmation page: the token goes in the body, not the URL. Needs no credential. Answers 200 for every well-formed token; an unknown, spent or expired token changes nothing. Works while the portal is off. Records no event.",
  action: "update",
  body: z.object({ token }),
  response: outcome,
  responseDescription: "Whether the token did something",
  event: personal,
  handler: ({ db, body }) => unsubscribe(db, body.token),
});

export default apiRouter()
  .openapi(...preview)
  .openapi(...oneClick)
  .openapi(...confirm);
