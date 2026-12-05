import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import {
  conversationDraftFiles,
  conversationDrafts,
  emailMailboxes,
} from "../../database/quills/schema/email-mailboxes";
import { files } from "../../database/quills/schema/files";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  deleteDraftAtProvider,
  pushMailboxDraftBestEffort,
} from "../framework/mailbox-bridge";
import {
  conversationParams,
  findConversation,
} from "../support/conversation-model";
import { assertConversationVisible } from "../support/visibility";
import { conversationDraftSchema, emailAddressInput } from "./schemas";

function toDraftItem(
  row: typeof conversationDrafts.$inferSelect,
  attachmentFileIds: string[],
) {
  return {
    id: row.id,
    conversationId: row.conversationId,
    mailboxId: row.mailboxId,
    authorPrincipalId: row.authorPrincipalId,
    to: row.toAddresses,
    cc: row.ccAddresses,
    bcc: row.bccAddresses,
    body: row.bodyText,
    attachmentFileIds,
    providerDraftId: row.providerDraftId,
    updatedAt: row.updatedAt,
  };
}

async function upsertDraftRow(
  db: Database,
  args: {
    conversationId: (typeof conversationDrafts.$inferInsert)["conversationId"];
    mailboxId: (typeof conversationDrafts.$inferInsert)["mailboxId"];
    authorPrincipalId: (typeof conversationDrafts.$inferInsert)["authorPrincipalId"];
    to: string[];
    cc: string[];
    bcc: string[];
    content: string;
    fileIds: Array<(typeof conversationDraftFiles.$inferInsert)["fileId"]>;
  },
) {
  const now = new Date();
  const fields = {
    toAddresses: args.to,
    ccAddresses: args.cc,
    bccAddresses: args.bcc,
    bodyText: args.content,
    updatedAt: now,
  };
  const [existing] = await db
    .select({ id: conversationDrafts.id })
    .from(conversationDrafts)
    .where(
      and(
        eq(conversationDrafts.conversationId, args.conversationId),
        eq(conversationDrafts.authorPrincipalId, args.authorPrincipalId),
      ),
    )
    .limit(1);
  const [saved] = existing
    ? await db
        .update(conversationDrafts)
        .set(fields)
        .where(eq(conversationDrafts.id, existing.id))
        .returning()
    : await db
        .insert(conversationDrafts)
        .values({
          conversationId: args.conversationId,
          mailboxId: args.mailboxId,
          authorPrincipalId: args.authorPrincipalId,
          ...fields,
        })
        .returning();
  await db
    .delete(conversationDraftFiles)
    .where(eq(conversationDraftFiles.draftId, saved!.id));
  if (args.fileIds.length > 0) {
    await db
      .insert(conversationDraftFiles)
      .values(args.fileIds.map((fileId) => ({ draftId: saved!.id, fileId })))
      .onConflictDoNothing();
  }
  return saved!;
}

async function loadDraftSyncMeta(
  db: Database,
  conv: {
    mailboxId: (typeof conversationDrafts.$inferInsert)["mailboxId"];
    subject: string | null;
  },
) {
  if (!conv.mailboxId) return undefined;
  const [mbx] = await db
    .select({ emailAddress: emailMailboxes.emailAddress })
    .from(emailMailboxes)
    .where(eq(emailMailboxes.id, conv.mailboxId))
    .limit(1);
  if (!mbx) return undefined;
  return {
    mailboxId: conv.mailboxId,
    fromAddress: mbx.emailAddress,
    subject: conv.subject
      ? conv.subject.startsWith("Re:")
        ? conv.subject
        : `Re: ${conv.subject}`
      : "Re: Support",
  };
}

const getDraft = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/drafts",
  operationId: "getQuillsConversationDraft",
  summary: "Get the caller's active reply draft for a conversation",
  action: "read",
  params: conversationParams,
  response: z.object({ draft: conversationDraftSchema.nullable() }),
  responseDescription: "Active reply draft or null",
  errors: { 404: "Conversation not found" },
  handler: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId);
    const [row] = await db
      .select()
      .from(conversationDrafts)
      .where(
        and(
          eq(conversationDrafts.conversationId, conv.id),
          eq(conversationDrafts.authorPrincipalId, actor.principalId),
        ),
      )
      .limit(1);
    if (!row) return { draft: null };
    const attached = await db
      .select({ fileId: conversationDraftFiles.fileId })
      .from(conversationDraftFiles)
      .where(eq(conversationDraftFiles.draftId, row.id));
    return {
      draft: toDraftItem(
        row,
        attached.map((a) => a.fileId),
      ),
    };
  },
});

const saveDraft = defineQuillsRoute({
  method: "put",
  path: "/conversations/{conversationId}/drafts",
  operationId: "saveQuillsConversationDraft",
  summary:
    "Create or update a synced customer-reply draft (never internal notes)",
  description:
    "Persists the reply draft locally, links attachment files so retention preserves them, and syncs to the connected mail provider's Drafts folder when present. Internal notes are strictly rejected.",
  action: "update",
  params: conversationParams,
  body: z.object({
    mode: z.enum(["reply"]).default("reply"),
    to: z.array(emailAddressInput).max(50).default([]),
    cc: z.array(emailAddressInput).max(50).default([]),
    bcc: z.array(emailAddressInput).max(50).default([]),
    body: z.string().max(100_000),
    attachmentFileIds: z
      .array(flexibleToTypeIdSchema("file"))
      .max(10)
      .default([]),
  }),
  response: z.object({ draft: conversationDraftSchema }),
  responseDescription: "Saved reply draft",
  errors: {
    400: "Internal notes cannot be synced as email drafts",
    403: "Read-only share cannot draft replies",
    404: "Conversation not found",
  },
  event: ({ params }, result) => ({
    type: "conversation.draft_updated",
    entityType: "conversation_draft",
    entityId: result.draft.id,
    payload: { conversationId: params.conversationId },
  }),
  prepare: async ({ db, actor, params, body }) => {
    if (body.mode !== "reply") {
      throw new HTTPException(400, {
        message: "Internal notes must never sync to an email provider.",
      });
    }
    const conv = await findConversation(db, params.conversationId);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const [existing] = await db
      .select({ providerDraftId: conversationDrafts.providerDraftId })
      .from(conversationDrafts)
      .where(
        and(
          eq(conversationDrafts.conversationId, conv.id),
          eq(conversationDrafts.authorPrincipalId, actor.principalId),
        ),
      )
      .limit(1);
    const syncMeta = await loadDraftSyncMeta(db, conv);
    return {
      syncMeta,
      existingProviderDraftId: existing?.providerDraftId ?? null,
    };
  },
  call: async (prepared, { workspaceId, body }) => {
    if (!prepared.syncMeta) {
      return { providerDraftId: prepared.existingProviderDraftId };
    }
    const providerDraftId = await pushMailboxDraftBestEffort({
      workspaceId,
      mailboxId: prepared.syncMeta.mailboxId,
      draft: {
        providerDraftId: prepared.existingProviderDraftId,
        from: prepared.syncMeta.fromAddress,
        to: body.to,
        cc: body.cc,
        bcc: body.bcc,
        subject: prepared.syncMeta.subject,
        text: body.body,
      },
    });
    return {
      providerDraftId: providerDraftId ?? prepared.existingProviderDraftId,
    };
  },
  handler: async ({ db, actor, params, body, called }) => {
    const conv = await findConversation(db, params.conversationId, true);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const fileIds = [...new Set(body.attachmentFileIds)];
    if (fileIds.length > 0) {
      const validFiles = await db
        .select({ id: files.id })
        .from(files)
        .where(
          and(
            inArray(files.id, fileIds),
            eq(files.kind, "attachment"),
            isNull(files.messageId),
            isNull(files.deletedAt),
            eq(files.uploadedById, actor.principalId),
          ),
        );
      if (validFiles.length !== fileIds.length) {
        throw new HTTPException(404, {
          message: "One or more draft attachment files were not found.",
        });
      }
    }
    const saved = await upsertDraftRow(db, {
      conversationId: conv.id,
      mailboxId: conv.mailboxId,
      authorPrincipalId: actor.principalId,
      to: body.to,
      cc: body.cc,
      bcc: body.bcc,
      content: body.body,
      fileIds,
    });
    if (
      called.providerDraftId &&
      called.providerDraftId !== saved.providerDraftId
    ) {
      await db
        .update(conversationDrafts)
        .set({ providerDraftId: called.providerDraftId })
        .where(eq(conversationDrafts.id, saved.id));
    }
    return {
      draft: toDraftItem(
        {
          ...saved,
          providerDraftId: called.providerDraftId ?? saved.providerDraftId,
        },
        fileIds,
      ),
    };
  },
});

const deleteDraft = defineQuillsRoute({
  method: "delete",
  path: "/conversations/{conversationId}/drafts",
  operationId: "deleteQuillsConversationDraft",
  summary:
    "Discard the caller's active reply draft and delete it at the provider",
  action: "update",
  params: conversationParams,
  response: z.object({ deleted: z.boolean() }),
  responseDescription: "Draft discard confirmation",
  errors: { 404: "Conversation not found" },
  event: ({ params }, result) =>
    result.deleted && {
      type: "conversation.draft_deleted",
      entityType: "conversation_draft",
      entityId: params.conversationId,
      payload: { conversationId: params.conversationId },
    },
  prepare: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const [row] = await db
      .select({
        mailboxId: conversationDrafts.mailboxId,
        providerDraftId: conversationDrafts.providerDraftId,
      })
      .from(conversationDrafts)
      .where(
        and(
          eq(conversationDrafts.conversationId, conv.id),
          eq(conversationDrafts.authorPrincipalId, actor.principalId),
        ),
      )
      .limit(1);
    return { remote: row ?? null };
  },
  call: async (prepared, { workspaceId }) => {
    if (prepared.remote?.mailboxId && prepared.remote.providerDraftId) {
      await deleteDraftAtProvider(
        workspaceId,
        prepared.remote.mailboxId,
        prepared.remote.providerDraftId,
      ).catch(() => {});
    }
    return { ok: true as const };
  },
  handler: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId, true);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const [deleted] = await db
      .delete(conversationDrafts)
      .where(
        and(
          eq(conversationDrafts.conversationId, conv.id),
          eq(conversationDrafts.authorPrincipalId, actor.principalId),
        ),
      )
      .returning({ id: conversationDrafts.id });
    return { deleted: Boolean(deleted) };
  },
});

export const conversationDraftsRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...getDraft)
  .openapi(...saveDraft)
  .openapi(...deleteDraft);
