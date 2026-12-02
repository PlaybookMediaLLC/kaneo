import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  SPAM_BLOCK_KINDS,
  spamBlocks,
} from "../../database/quills/schema/spam-blocks";
import { normalizeCidr, normalizeEmailDomain } from "../framework/anti-spam";
import { defineQuillsRoute } from "../framework/define-route";

// Workspace-scoped spam blocklist CRUD (#320): block IPv4/IPv6 CIDR ranges, email domains,
// or individual visitor principals from writing to widget/portal/email surfaces.

const kindDescription =
  "What the block matches. `ip_cidr`: a client IPv4 or IPv6 address range in CIDR notation; `email_domain`: the domain of a sender's email address; `visitor_principal`: one visitor (a customer principal with no account).";
const enforcement =
  "A live block makes customer-facing write requests (portal, widget, signed-link and public routes) from a matching address or visitor answer 403, and drops inbound email whose sender's domain or visitor matches.";

const spamBlockSchema = z
  .object({
    id: z.string().openapi({
      description: "Spam block ID, a UUID.",
      example: "a12fa1a3-f7da-4e68-96c3-d0c8b87e52b0",
    }),
    kind: z.enum(SPAM_BLOCK_KINDS).openapi({
      description: kindDescription,
      example: "ip_cidr",
    }),
    value: z.string().openapi({
      description:
        "Normalized value the block matches. `ip_cidr`: the network in CIDR notation with host bits cleared (a single address gets `/32` or `/128`); `email_domain`: the lowercase domain; `visitor_principal`: the visitor's principal TypeID.",
      example: "203.0.113.0/24",
    }),
    reason: z.string().nullable().openapi({
      description:
        "Teammate note on why the address, domain or visitor is blocked. Null when none was given.",
      example: "Repeated spam chats from this range",
    }),
    createdByPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who created the block or last saved it. Null when that principal was deleted.",
      example: "principal_01m8rzbm5kfqfrqfhab8sk7x9b",
    }),
    expiresAt: nullableResponseTimestamp.openapi({
      description:
        "Time the block stops applying, in ISO 8601 UTC. Null when it never expires.",
      example: "2027-01-15T09:26:53.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description:
        "Time the block was first created, in ISO 8601 UTC. Saving the same block again does not change it.",
      example: "2026-12-16T09:26:53.000Z",
    }),
  })
  .openapi({ description: "A workspace spam block." });

const listBlocks = defineQuillsRoute({
  method: "get",
  path: "/support/spam-blocks",
  operationId: "listQuillsSpamBlocks",
  summary: "List active workspace spam blocks",
  description: `Lists the workspace's spam blocks that have not expired, newest first, at most 500. ${enforcement} Requires the \`read\` permission.`,
  action: "read",
  query: z.object({
    kind: z
      .enum(SPAM_BLOCK_KINDS)
      .optional()
      .openapi({
        description: `Only blocks of this kind. All kinds when omitted. ${kindDescription}`,
        example: "email_domain",
      }),
  }),
  response: z.object({
    items: z.array(spamBlockSchema).openapi({
      description:
        "Active spam blocks, newest first. Expired blocks are left out.",
    }),
  }),
  responseDescription:
    "Active spam blocks (CIDR ranges, email domains, visitors)",
  handler: async ({ db, query }) => {
    const live = or(
      isNull(spamBlocks.expiresAt),
      gt(spamBlocks.expiresAt, sql`now()`),
    );
    const rows = await db
      .select({
        id: spamBlocks.id,
        kind: spamBlocks.kind,
        value: spamBlocks.value,
        reason: spamBlocks.reason,
        createdByPrincipalId: spamBlocks.createdByPrincipalId,
        expiresAt: spamBlocks.expiresAt,
        createdAt: spamBlocks.createdAt,
      })
      .from(spamBlocks)
      .where(
        and(live, query.kind ? eq(spamBlocks.kind, query.kind) : undefined),
      )
      .orderBy(desc(spamBlocks.createdAt))
      .limit(500);
    return { items: rows };
  },
});

const createBlock = defineQuillsRoute({
  method: "post",
  path: "/support/spam-blocks",
  operationId: "createQuillsSpamBlock",
  summary: "Create or update a workspace spam block",
  description: `Blocks an IPv4 or IPv6 address range (for example \`203.0.113.0/24\`), an email domain (for example \`spammer.example\`) or one visitor. The value is normalized first. Idempotent by kind and normalized value: saving an existing block replaces its reason and expiry and records the caller as its creator, and keeps its ID and creation time. ${enforcement} Requires the \`update\` permission. Records a \`spam_block.created\` event, also when an existing block is saved again.`,
  action: "update",
  body: z.object({
    kind: z.enum(SPAM_BLOCK_KINDS).openapi({
      description: kindDescription,
      example: "ip_cidr",
    }),
    value: z.string().trim().min(1).max(255).openapi({
      description:
        "What to block, up to 255 characters. `ip_cidr`: an IPv4 or IPv6 address, with an optional `/prefix` (a bare address blocks that address only); host bits are cleared. `email_domain`: a domain such as `spammer.example`; a leading `@` is dropped and it is lowercased. `visitor_principal`: the visitor's principal TypeID or UUID; a teammate's principal is refused.",
      example: "203.0.113.0/24",
    }),
    reason: z.string().trim().max(500).nullable().optional().openapi({
      description:
        "Teammate note on why the block exists, up to 500 characters. Null or omitted stores no note, also replacing the note of an existing block.",
      example: "Repeated spam chats from this range",
    }),
    expiresInDays: z
      .number()
      .int()
      .min(1)
      .max(3650)
      .nullable()
      .optional()
      .openapi({
        description:
          "Number of days from now until the block expires, from 1 to 3650. Defaults to 30 when omitted. Null makes the block permanent.",
        example: 30,
      }),
  }),
  response: spamBlockSchema,
  responseDescription: "The created or updated spam block",
  errors: {
    400: "The value is not a valid IP address or CIDR range, email domain, or principal ID",
    404: "No visitor principal with that ID, or the principal belongs to a teammate",
  },
  event: (_input, result) => ({
    type: "spam_block.created",
    entityType: "spam_block",
    entityId: result.id,
    payload: { kind: result.kind, value: result.value },
  }),
  handler: async ({ db, actor, body }) => {
    let normalized: string | null = null;
    if (body.kind === "ip_cidr") {
      normalized = normalizeCidr(body.value);
      if (!normalized) {
        throw new HTTPException(400, {
          message: "Invalid IP address or CIDR range",
        });
      }
    } else if (body.kind === "email_domain") {
      normalized = normalizeEmailDomain(body.value);
      if (!normalized) {
        throw new HTTPException(400, {
          message: "Invalid email domain",
        });
      }
    } else {
      const parsedId = flexibleToTypeIdSchema("principal").safeParse(
        body.value,
      );
      if (!parsedId.success) {
        throw new HTTPException(400, {
          message: "Invalid visitor principal ID",
        });
      }
      const [visitor] = await db
        .select({ id: principal.id })
        .from(principal)
        .where(
          and(eq(principal.id, parsedId.data), isNull(principal.kaneoUserId)),
        )
        .limit(1);
      if (!visitor) {
        throw new HTTPException(404, {
          message: "Visitor principal not found",
        });
      }
      normalized = visitor.id;
    }

    const expiresAt =
      body.expiresInDays === null
        ? null
        : new Date(
            Date.now() + (body.expiresInDays ?? 30) * 24 * 60 * 60 * 1000,
          );

    const [row] = await db
      .insert(spamBlocks)
      .values({
        kind: body.kind,
        value: normalized,
        reason: body.reason ?? null,
        createdByPrincipalId: actor.principalId,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [spamBlocks.workspaceId, spamBlocks.kind, spamBlocks.value],
        set: {
          reason: body.reason ?? null,
          expiresAt,
          createdByPrincipalId: actor.principalId,
        },
      })
      .returning({
        id: spamBlocks.id,
        kind: spamBlocks.kind,
        value: spamBlocks.value,
        reason: spamBlocks.reason,
        createdByPrincipalId: spamBlocks.createdByPrincipalId,
        expiresAt: spamBlocks.expiresAt,
        createdAt: spamBlocks.createdAt,
      });

    return row!;
  },
});

const deleteBlock = defineQuillsRoute({
  method: "delete",
  path: "/support/spam-blocks/{blockId}",
  operationId: "deleteQuillsSpamBlock",
  summary: "Remove a workspace spam block",
  description:
    "Permanently deletes a spam block, active or expired, so it stops applying at once. Requires the `update` permission. Records a `spam_block.deleted` event.",
  action: "update",
  params: z.object({
    blockId: z.string().uuid().openapi({
      description: "Spam block ID, a UUID.",
      example: "a12fa1a3-f7da-4e68-96c3-d0c8b87e52b0",
    }),
  }),
  response: z.object({
    deleted: z.literal(true).openapi({
      description: "Always `true`: the block was deleted.",
      example: true,
    }),
    id: z.string().openapi({
      description: "ID of the deleted spam block.",
      example: "a12fa1a3-f7da-4e68-96c3-d0c8b87e52b0",
    }),
  }),
  responseDescription: "The removed spam block",
  errors: { 404: "No spam block with that ID in this workspace" },
  event: ({ params }) => ({
    type: "spam_block.deleted",
    entityType: "spam_block",
    entityId: params.blockId,
  }),
  handler: async ({ db, params }) => {
    const [deleted] = await db
      .delete(spamBlocks)
      .where(eq(spamBlocks.id, params.blockId))
      .returning({ id: spamBlocks.id });
    if (!deleted) {
      throw new HTTPException(404, { message: "Spam block not found" });
    }
    return { deleted: true as const, id: deleted.id };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listBlocks)
  .openapi(...createBlock)
  .openapi(...deleteBlock);
