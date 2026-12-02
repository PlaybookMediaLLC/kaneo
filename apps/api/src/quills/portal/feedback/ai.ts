import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../openapi";
import {
  chatJson,
  requireAi,
  toHttp,
  untrusted,
  type Message,
} from "../../assistant/provider";
import { logUsage } from "../../assistant/runs";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { idList } from "../../feedback/schemas";
import { notFound } from "../../feedback/visibility";
import {
  releaseAiBudget,
  reserveAiBudget,
  tokenCeiling,
} from "../../assistant/budget";
import {
  capabilities,
  forbidden,
  title,
  viewerFor,
  visibleBoards,
  type Customer,
  type Viewer,
} from "./viewer";

// AI help for the customer composer in the portal and the widget (RFC 0003 feature 4, issue #106).
// The model suggests a title from the customer's own words and picks one of the boards that take
// the caller's posts. Nothing is stored, and the customer's text is never rewritten: the customer
// confirms the title and board by submitting the post. The provider call holds no database connection.

const MAX_TOKENS = 300;
const answer = z.object({
  title: z.string().min(1),
  boardId: z.string().nullable().optional(),
});

/** The boards that take the caller's posts. A given board or boardIds scope must intersect them. */
async function submittable(
  db: Database,
  viewer: Viewer,
  boardId?: string,
  boardIds?: readonly string[],
) {
  const visible = await visibleBoards(db, viewer);
  let boards = visible.filter(
    (board) => capabilities(viewer, board.access).canSubmit,
  );
  if (boardIds) {
    const allowed = new Set(boardIds);
    boards = boards.filter((board) => allowed.has(board.id));
  }
  if (boardId && !visible.some((board) => board.id === boardId))
    throw notFound("Board");
  if (boardId && !boards.some((board) => board.id === boardId))
    throw forbidden("Submissions are not open to you on this board");
  if (!boards.length) throw forbidden("Submissions are not open to you");
  return boards;
}

export const improvePostDraft = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    method: "post",
    path: `/${audience}/post-draft/improve`,
    operationId: `improveQuills${title(audience)}PostDraft`,
    summary: "Suggest a title and a board for a draft post",
    description: `Asks the workspace's AI model for a title written from the customer's own words and for one of the boards that take the caller's posts (the first 50 by name reach the model). The customer's text is not changed and nothing is saved; the customer confirms by submitting the post. Uses the workspace's AI budget and logs the usage. 409 when AI is not configured or the workspace reached its monthly AI limit, 502 when the provider fails. Limited to 10 requests per 10 minutes per client IP and workspace. ${
      audience === "portal"
        ? "Each signed-in account has the same limit of its own. The caller authenticates with their session cookie."
        : "Send the widget session token as `Authorization: Bearer <token>`."
    }`,
    action: "create",
    rateLimit: { limit: 10, windowSeconds: 600, per: "caller" },
    body: z
      .object({
        title: z.string().trim().max(200).openapi({
          description:
            "The customer's draft title; may be empty when details is set",
          example: "csv export",
        }),
        details: z.string().trim().max(4000).openapi({
          description:
            "The customer's draft body; may be empty when title is set",
          example: "I need to export all posts to a spreadsheet every month.",
        }),
        boardId: flexibleToTypeIdSchema("board").optional().openapi({
          description:
            "Board that the customer already picked. It must take the caller's posts; the answer falls back to it when the model picks no valid board.",
          example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
        }),
        boardIds: idList("board").min(1).optional(),
      })
      .refine((body) => body.title || body.details, {
        message: "Provide a title or details",
      }),
    prepare: async ({ db, caller, body }) => {
      // A closed portal or widget is 404 before the AI check, like every customer route.
      const viewer = await viewerFor(db, audience, caller);
      const boards = await submittable(db, viewer, body.boardId, body.boardIds);
      requireAi();
      // shortcut: the first 50 boards by name reach the prompt; send a shortlist if workspaces have more.
      const shown = boards.slice(0, 50).map((board) => ({
        id: board.id,
        name: board.name,
        description: board.description?.slice(0, 200) ?? null,
      }));
      const messages: Message[] = [
        {
          role: "system",
          content: [
            "You help a customer write a feedback post. Write a short, clear title (at most 200 characters) for their feedback, in the language of their text.",
            "Use only what the customer wrote: keep their meaning, and never add facts, features, numbers or claims that are not in their text.",
            "Pick the board that fits best by its id, or null.",
            'Answer with one JSON object: {"title": string, "boardId": string | null}.',
          ].join("\n"),
        },
        {
          role: "user",
          content: [
            untrusted(
              "draft",
              JSON.stringify({ title: body.title, details: body.details }),
            ),
            untrusted("boards", JSON.stringify(shown)),
          ].join("\n"),
        },
      ];
      const reservation = await reserveAiBudget(
        db,
        `${audience}_post_draft`,
        tokenCeiling(messages, MAX_TOKENS),
      );
      return { messages, reservation };
    },
    call: async ({ messages, reservation }) => ({
      ...(await chatJson(answer, messages, MAX_TOKENS).catch((error) => {
        throw toHttp(error);
      })),
      reservation,
    }),
    response: z.object({
      title: z.string().max(200).openapi({
        description: "Suggested post title, in the language of the draft",
        example: "Monthly CSV export of all posts",
      }),
      boardId: z.string().nullable().openapi({
        description:
          "Suggested board: the model's pick if it takes the caller's posts, else the boardId sent. Null when neither applies.",
        example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
      }),
      boardName: z.string().nullable().openapi({
        description: "Name of the suggested board. Null when boardId is null.",
        example: "Feature requests",
      }),
    }),
    responseDescription: "The suggested title and board; nothing is saved",
    errors: {
      403: "The account is blocked, the portal does not admit the caller, or no board (or not the given board) takes the caller's posts",
      404: "The given board does not exist or the caller cannot see it, or the portal or widget is off",
      409: "AI is not configured, or the workspace reached its monthly AI limit",
      502: "The AI provider failed",
    },
    event: {
      none: "A suggestion changes no domain data; the usage log row is its record",
    },
    handler: async ({ db, caller, body, called }) => {
      const viewer = await viewerFor(db, audience, caller);
      const boards = await submittable(db, viewer, body.boardId, body.boardIds);
      await releaseAiBudget(db, called.reservation);
      await logUsage(db, [
        {
          step: `${audience}_post_draft`,
          callType: "chat_completion",
          usage: called.usage,
        },
      ]);
      // Only a board that takes the caller's posts, never one the model made up.
      const chosen =
        boards.find((board) => board.id === called.value.boardId) ??
        boards.find((board) => board.id === body.boardId);
      return {
        title: called.value.title.trim().slice(0, 200),
        boardId: chosen?.id ?? null,
        boardName: chosen?.name ?? null,
      };
    },
  });

export default apiRouter().openapi(...improvePostDraft("portal"));
