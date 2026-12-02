import { eq } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { posts } from "../../database/quills/schema/posts";
import { identifyCustomer } from "../directory/identify-customer";
import { fieldValuesInput } from "../feedback/custom-fields";
import { insertPost } from "../feedback/posts";
import { loadProjects } from "../feedback/visibility";
import {
  defineQuillsRoute,
  type QuillsChange,
} from "../framework/define-route";
import { externalKey, externalType, externalUrl, requester } from "./app-posts";

const createPost = defineQuillsRoute({
  audience: "app",
  capability: "write:feedback",
  method: "post",
  path: "/posts",
  operationId: "createQuillsAppPost",
  summary: "Create a post from a sidebar app",
  description:
    "Creates a post on a board that the API key's owner can see. The requester, when given, is identified as a customer and becomes the author and first voter; the key's owner is recorded as the teammate who tracks the post. Without a requester the key's owner is the author. With `link`, the external item is linked to the new post. Records `post.created` and `app.post_created` events, plus `app.post_linked` with a link and `user.identified` with a requester. Each call creates a new post.",
  action: "create",
  body: z.object({
    boardId: flexibleToTypeIdSchema("board").openapi({
      description: "The board to file the post on, from `listQuillsAppBoards`.",
      example: "board_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    title: z.string().trim().min(1).max(200).openapi({
      description: "The post title.",
      example: "Export invoices as PDF",
    }),
    content: z.string().trim().max(10000).default("").openapi({
      description: "The post body as plain text. Default: empty.",
      example: "Our finance team needs PDF invoices for their records.",
    }),
    link: z
      .object({ externalType, externalKey, externalUrl })
      .optional()
      .openapi({
        description:
          "The external item to link to the new post, such as the ticket the request came from.",
      }),
    requester,
    customFields: fieldValuesInput.optional(),
  }),
  response: z.object({
    id: z.string().openapi({
      description: "The new post's ID.",
      example: "post_01m8rxfrbhfzr9r837k90wcggm",
    }),
    title: z.string().openapi({
      description: "The post title.",
      example: "Export invoices as PDF",
    }),
    boardId: z.string().openapi({
      description: "The post's board.",
      example: "board_01m8rxfrbhfzr9r83a29m5ke14",
    }),
    statusId: z.string().nullable().openapi({
      description: "The post's status. Null when it has none.",
      example: "post_status_01m8rxfrbhfzr9r84qkepvgcsq",
    }),
    voteCount: z.number().openapi({
      description: "The post's vote count: 1 when the requester voted.",
      example: 1,
    }),
    authorPrincipalId: z.string().openapi({
      description:
        "The author: the requester's customer principal, or the API key owner's principal without a requester.",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the post was created.",
      example: "2026-11-30T14:05:00.000Z",
    }),
    linkId: z.string().nullable().openapi({
      description: "The new external link's ID. Null without `link`.",
      example: "post_external_link_01m8rxfrbhfzr9r84wtdjjzmgm",
    }),
  }),
  responseDescription: "The created post",
  errors: {
    400: "A custom field value is missing, unknown or of the wrong type",
    404: "The board does not exist, or the API key's owner cannot see it",
    409: "The requester's email belongs to a teammate",
  },
  event: ({ body }, result) => {
    const post = { entityType: "post", entityId: result.id } as const;
    const changes: QuillsChange[] = [
      {
        type: "post.created",
        ...post,
        payload: {
          boardId: result.boardId,
          ...(body.requester && {
            onBehalfOf: result.authorPrincipalId,
            source: "app",
          }),
        },
      },
      {
        type: "app.post_created",
        ...post,
        payload: { boardId: result.boardId },
      },
    ];
    if (body.link)
      changes.push({
        type: "app.post_linked",
        ...post,
        payload: {
          externalType: body.link.externalType,
          externalKey: body.link.externalKey,
        },
      });
    if (body.requester)
      changes.push({
        type: "user.identified",
        entityType: "principal",
        entityId: result.authorPrincipalId,
      });
    return changes;
  },
  load: loadProjects,
  handler: async ({ db, actor, body, loaded: projects }) => {
    const author =
      body.requester && (await identifyCustomer(db, body.requester));
    const postId = await insertPost(db, actor, projects, {
      boardId: body.boardId,
      title: body.title,
      content: body.content,
      tagIds: [],
      author: author ? author.principalId : undefined,
      source: "app",
      customFields: body.customFields,
    });
    const [link] = body.link
      ? await db
          .insert(postExternalLinks)
          .values({
            postId,
            integrationType: body.link.externalType,
            externalId: body.link.externalKey,
            externalUrl: body.link.externalUrl ?? null,
            origin: "sidebar",
            createdByPrincipalId: actor.principalId,
          })
          .returning({ id: postExternalLinks.id })
      : [];
    const [post] = await db
      .select({
        id: posts.id,
        title: posts.title,
        boardId: posts.boardId,
        statusId: posts.statusId,
        voteCount: posts.voteCount,
        authorPrincipalId: posts.principalId,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .where(eq(posts.id, postId));
    return { ...post!, linkId: link?.id ?? null };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...createPost,
);
