import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  conversationMessages,
  conversationParticipants,
  conversations,
  conversationTagAssignments,
} from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import {
  supportMergeRecords,
  type SupportMergeSnapshot,
} from "../../database/quills/schema/support-merges";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { ticketSubscriptions } from "../../database/quills/schema/ticket-subscriptions";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  reparentWorkItemLinks,
  restoreReparentedLinks,
  type ReparentedLinkRecord,
} from "../links/lifecycle";
import { findConversation, preview } from "./conversation-model";
import {
  assertConversationVisible,
  conversationVisibilitySql,
} from "./visibility";

// Reversible conversation and ticket merges (#322):
// - Preview detects cross-requester and cross-company merges, message & attachment counts.
// - Merge requires explicit confirmCrossRequester / confirmCrossCompany flags when crossing
//   requester or company boundaries (409 otherwise).
// - Silent to customers by default (notifyRequester defaults to false).
// - Moves conversation_messages cleanly (preserving files.messageId attachments automatically).
// - Stores complete snapshot in quills.support_merge_records so Undo restores byte-for-byte.

const mergeRecordSchema = z
  .object({
    id: z.string().openapi({
      description: "Merge record ID, a UUID. Use it to undo the merge.",
      example: "3da2c4ff-fd19-41fe-887b-a4abfdcd52fe",
    }),
    entityKind: z.enum(["conversation", "ticket"]).openapi({
      description:
        "What was merged. `conversation`: a conversation into another; `ticket`: a ticket into another.",
      example: "conversation",
    }),
    sourceId: z.string().openapi({
      description:
        "ID of the conversation or ticket that was merged away (the source).",
      example: "conversation_01m8rzbm5kfqfrqfj1rjzd94ch",
    }),
    targetId: z.string().openapi({
      description:
        "ID of the conversation or ticket that the source was merged into (the target).",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    crossRequester: z.boolean().openapi({
      description: "Whether the source and target had different requesters.",
      example: false,
    }),
    crossCompany: z.boolean().openapi({
      description:
        "Whether the source and target belonged to different companies, both known.",
      example: false,
    }),
    notifyRequester: z.boolean().openapi({
      description:
        "Whether the merge notices in the conversations were posted as customer-visible system messages rather than internal notes. A ticket's own merge note is always internal.",
      example: false,
    }),
    mergedByPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who merged. Null when that principal was deleted.",
      example: "principal_01m8rzbm5kfqfrqfhab8sk7x9b",
    }),
    undoneAt: nullableResponseTimestamp.openapi({
      description:
        "Time the merge was undone, in ISO 8601 UTC. Null while it's in place.",
      example: null,
    }),
    undoneByPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who undid the merge. Null while it's in place or when that principal was deleted.",
      example: null,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time of the merge, in ISO 8601 UTC.",
      example: "2026-12-16T09:26:53.000Z",
    }),
  })
  .openapi({
    description:
      "A reversible merge of one conversation or ticket into another, with what's needed to undo it kept on the server.",
  });

const mergeParams = z.object({
  mergeId: z.string().uuid().openapi({
    description: "Merge record ID, a UUID, as returned by the merge.",
    example: "3da2c4ff-fd19-41fe-887b-a4abfdcd52fe",
  }),
});
const confirmCrossRequester =
  "Set to `true` to allow a merge between different requesters. Defaults to `false`; such a merge then answers 409.";
const confirmCrossCompany =
  "Set to `true` to allow a merge between different companies. Defaults to `false`; such a merge then answers 409.";

async function refreshConversationSummary(
  db: Database,
  conversationId: string,
) {
  const [latest] = await db
    .select({
      content: conversationMessages.content,
      createdAt: conversationMessages.createdAt,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId as never),
        eq(conversationMessages.isInternal, false),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(
      desc(conversationMessages.createdAt),
      desc(conversationMessages.id),
    )
    .limit(1);
  await db
    .update(conversations)
    .set({
      ...(latest ? { lastMessageAt: latest.createdAt } : {}),
      lastMessagePreview: latest ? preview(latest.content) : null,
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversationId as never));
}

async function principalCompany(
  db: Database,
  principalId: string | null | undefined,
): Promise<string | null> {
  if (!principalId) return null;
  const [row] = await db
    .select({ companyId: principal.companyId })
    .from(principal)
    .where(eq(principal.id, principalId as never))
    .limit(1);
  return row?.companyId ?? null;
}

/** Performs one reversible conversation merge inside the caller's transaction. */
async function mergeOneConversation(
  db: Database,
  actorPrincipalId: string | null,
  sourceId: string,
  targetId: string,
  opts: {
    confirmCrossRequester: boolean;
    confirmCrossCompany: boolean;
    notifyRequester: boolean;
  },
) {
  if (sourceId === targetId) {
    throw new HTTPException(400, {
      message: "Cannot merge a conversation into itself",
    });
  }
  const source = await findConversation(db, sourceId as never, true);
  const target = await findConversation(db, targetId as never, true);

  if (
    source.visibility !== target.visibility ||
    source.visibility === "private"
  ) {
    throw new HTTPException(409, {
      message: "Private conversations cannot be merged",
    });
  }

  if (source.mergedIntoConversationId) {
    throw new HTTPException(409, {
      message: "Source conversation is already merged",
    });
  }
  if (target.mergedIntoConversationId) {
    throw new HTTPException(409, {
      message: "Target conversation is already merged",
    });
  }

  const crossRequester =
    source.visitorPrincipalId !== target.visitorPrincipalId;
  const sourceCompany = await principalCompany(db, source.visitorPrincipalId);
  const targetCompany = await principalCompany(db, target.visitorPrincipalId);
  const crossCompany =
    sourceCompany !== null &&
    targetCompany !== null &&
    sourceCompany !== targetCompany;

  if (crossRequester && !opts.confirmCrossRequester) {
    throw new HTTPException(409, {
      message:
        "Conversations belong to different requesters; set confirmCrossRequester=true to confirm",
    });
  }
  if (crossCompany && !opts.confirmCrossCompany) {
    throw new HTTPException(409, {
      message:
        "Conversations belong to different companies; set confirmCrossCompany=true to confirm",
    });
  }

  // Move all messages from source -> target (files.messageId follows automatically)
  const movedMsgs = await db
    .update(conversationMessages)
    .set({ conversationId: target.id })
    .where(eq(conversationMessages.conversationId, source.id))
    .returning({ id: conversationMessages.id });

  // Copy tags that target does not already have
  const sourceTags = await db
    .select({ tagId: conversationTagAssignments.conversationTagId })
    .from(conversationTagAssignments)
    .where(eq(conversationTagAssignments.conversationId, source.id));
  const targetTags = new Set(
    (
      await db
        .select({ tagId: conversationTagAssignments.conversationTagId })
        .from(conversationTagAssignments)
        .where(eq(conversationTagAssignments.conversationId, target.id))
    ).map((r) => r.tagId),
  );
  const addedTagIds: string[] = [];
  for (const { tagId } of sourceTags) {
    if (!targetTags.has(tagId)) {
      await db
        .insert(conversationTagAssignments)
        .values({ conversationId: target.id, conversationTagId: tagId })
        .onConflictDoNothing();
      addedTagIds.push(tagId);
    }
  }

  // Copy participants that target does not already have
  const sourceParts = await db
    .select({ principalId: conversationParticipants.principalId })
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, source.id));
  const targetParts = new Set(
    (
      await db
        .select({ principalId: conversationParticipants.principalId })
        .from(conversationParticipants)
        .where(eq(conversationParticipants.conversationId, target.id))
    ).map((r) => r.principalId),
  );
  const addedParticipantIds: string[] = [];
  for (const { principalId } of sourceParts) {
    if (!targetParts.has(principalId)) {
      await db
        .insert(conversationParticipants)
        .values({ conversationId: target.id, principalId })
        .onConflictDoNothing();
      addedParticipantIds.push(principalId);
    }
  }

  // Insert internal audit notices (silent to customers unless notifyRequester=true)
  const [targetNotice] = await db
    .insert(conversationMessages)
    .values({
      conversationId: target.id,
      principalId: null,
      senderType: "system",
      isInternal: !opts.notifyRequester,
      content: `Merged conversation ${source.id} into this conversation (${movedMsgs.length} messages moved).`,
      metadata: {
        mergeAudit: {
          kind: "conversation",
          sourceId: source.id,
          targetId: target.id,
        },
      } as never,
    })
    .returning({ id: conversationMessages.id });

  const [sourceNotice] = await db
    .insert(conversationMessages)
    .values({
      conversationId: source.id,
      principalId: null,
      senderType: "system",
      isInternal: !opts.notifyRequester,
      content: `This conversation was merged into ${target.id}.`,
      metadata: {
        mergeAudit: {
          kind: "conversation",
          sourceId: source.id,
          targetId: target.id,
        },
      } as never,
    })
    .returning({ id: conversationMessages.id });

  const reparentedWorkItemLinks = await reparentWorkItemLinks(
    db,
    "conversation",
    source.id,
    target.id,
  );

  const now = new Date();
  const snapshot: SupportMergeSnapshot = {
    movedMessageIds: movedMsgs.map((m) => m.id),
    addedTagIds,
    addedParticipantIds,
    targetNoticeMessageId: targetNotice?.id ?? null,
    sourceNoticeMessageId: sourceNotice?.id ?? null,
    reparentedWorkItemLinks,
    sourceBefore: {
      status: source.status,
      resolvedAt: source.resolvedAt?.toISOString() ?? null,
      endReason: source.endReason ?? null,
      endNote: source.endNote ?? null,
      archivedAt: source.archivedAt?.toISOString() ?? null,
    },
  };

  await db
    .update(conversations)
    .set({
      status: "closed",
      endReason: "merged",
      resolvedAt: now,
      mergedIntoConversationId: target.id,
      mergedAt: now,
      updatedAt: now,
    })
    .where(eq(conversations.id, source.id));

  await refreshConversationSummary(db, target.id);

  const [record] = await db
    .insert(supportMergeRecords)
    .values({
      entityKind: "conversation",
      sourceId: source.id,
      targetId: target.id,
      crossRequester,
      crossCompany,
      notifyRequester: opts.notifyRequester,
      mergedByPrincipalId: actorPrincipalId as never,
      snapshot,
    })
    .returning({
      id: supportMergeRecords.id,
      entityKind: supportMergeRecords.entityKind,
      sourceId: supportMergeRecords.sourceId,
      targetId: supportMergeRecords.targetId,
      crossRequester: supportMergeRecords.crossRequester,
      crossCompany: supportMergeRecords.crossCompany,
      notifyRequester: supportMergeRecords.notifyRequester,
      mergedByPrincipalId: supportMergeRecords.mergedByPrincipalId,
      undoneAt: supportMergeRecords.undoneAt,
      undoneByPrincipalId: supportMergeRecords.undoneByPrincipalId,
      createdAt: supportMergeRecords.createdAt,
    });

  return record!;
}

async function undoOneConversationMerge(
  db: Database,
  actorPrincipalId: string | null,
  mergeId: string,
) {
  const [row] = await db
    .select()
    .from(supportMergeRecords)
    .where(
      and(
        eq(supportMergeRecords.id, mergeId),
        eq(supportMergeRecords.entityKind, "conversation"),
      ),
    )
    .for("update");
  if (!row) throw new HTTPException(404, { message: "Merge record not found" });
  if (row.undoneAt) {
    throw new HTTPException(409, { message: "Merge was already undone" });
  }
  const lockedIds = [row.sourceId, row.targetId].sort();
  const lockedConvs = await db
    .select({
      id: conversations.id,
      mergedInto: conversations.mergedIntoConversationId,
      visibility: conversations.visibility,
      ownerPrincipalId: conversations.ownerPrincipalId,
    })
    .from(conversations)
    .where(inArray(conversations.id, lockedIds as never[]))
    .orderBy(conversations.id)
    .for("update");
  const targetRow = lockedConvs.find((c) => c.id === row.targetId);
  const sourceRow = lockedConvs.find((c) => c.id === row.sourceId);
  if (actorPrincipalId) {
    const actorRef = { principalId: actorPrincipalId as never };
    for (const conv of lockedConvs) {
      await assertConversationVisible(db, conv, actorRef, {
        requireReply: true,
      });
    }
  }
  if (targetRow?.mergedInto) {
    throw new HTTPException(409, {
      message: "Undo the later merge on the target conversation first",
    });
  }
  if (
    sourceRow &&
    sourceRow.mergedInto &&
    sourceRow.mergedInto !== row.targetId
  ) {
    throw new HTTPException(409, {
      message: "Source conversation is now merged into a different target",
    });
  }

  const snap = row.snapshot;
  // Move messages back to source conversation (attachments follow automatically)
  if (snap.movedMessageIds.length) {
    await db
      .update(conversationMessages)
      .set({ conversationId: row.sourceId as never })
      .where(
        and(
          eq(conversationMessages.conversationId, row.targetId as never),
          inArray(conversationMessages.id, snap.movedMessageIds as never[]),
        ),
      );
  }
  // Remove merge audit notices
  const noticeIds = [
    snap.targetNoticeMessageId,
    snap.sourceNoticeMessageId,
  ].filter((x): x is string => Boolean(x));
  if (noticeIds.length) {
    await db
      .delete(conversationMessages)
      .where(inArray(conversationMessages.id, noticeIds as never[]));
  }
  // Remove tags & participants that were newly added during merge
  if (snap.addedTagIds?.length) {
    await db
      .delete(conversationTagAssignments)
      .where(
        and(
          eq(conversationTagAssignments.conversationId, row.targetId as never),
          inArray(
            conversationTagAssignments.conversationTagId,
            snap.addedTagIds as never[],
          ),
        ),
      );
  }
  if (snap.addedParticipantIds?.length) {
    await db
      .delete(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, row.targetId as never),
          inArray(
            conversationParticipants.principalId,
            snap.addedParticipantIds as never[],
          ),
        ),
      );
  }
  if (snap.reparentedWorkItemLinks?.length) {
    await restoreReparentedLinks(
      db,
      "conversation",
      row.sourceId,
      row.targetId,
      snap.reparentedWorkItemLinks as ReparentedLinkRecord[],
    );
  }
  // Restore exact original source state
  await db
    .update(conversations)
    .set({
      status: snap.sourceBefore.status as never,
      resolvedAt: snap.sourceBefore.resolvedAt
        ? new Date(snap.sourceBefore.resolvedAt)
        : null,
      endReason: snap.sourceBefore.endReason ?? null,
      endNote: snap.sourceBefore.endNote ?? null,
      archivedAt: snap.sourceBefore.archivedAt
        ? new Date(snap.sourceBefore.archivedAt)
        : null,
      mergedIntoConversationId: null,
      mergedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, row.sourceId as never));

  await refreshConversationSummary(db, row.sourceId);
  await refreshConversationSummary(db, row.targetId);

  const [updated] = await db
    .update(supportMergeRecords)
    .set({
      undoneAt: new Date(),
      undoneByPrincipalId: actorPrincipalId as never,
    })
    .where(eq(supportMergeRecords.id, row.id))
    .returning({
      id: supportMergeRecords.id,
      entityKind: supportMergeRecords.entityKind,
      sourceId: supportMergeRecords.sourceId,
      targetId: supportMergeRecords.targetId,
      crossRequester: supportMergeRecords.crossRequester,
      crossCompany: supportMergeRecords.crossCompany,
      notifyRequester: supportMergeRecords.notifyRequester,
      mergedByPrincipalId: supportMergeRecords.mergedByPrincipalId,
      undoneAt: supportMergeRecords.undoneAt,
      undoneByPrincipalId: supportMergeRecords.undoneByPrincipalId,
      createdAt: supportMergeRecords.createdAt,
    });
  return updated!;
}

// --- Conversation Merge Routes ---

const previewConversationMerge = defineQuillsRoute({
  method: "post",
  path: "/conversations/merge/preview",
  operationId: "previewQuillsConversationMerge",
  summary:
    "Preview merging one or more conversations into a target conversation",
  description:
    "Reports what merging the source conversations into the target would do, and changes nothing: how many messages and attachments would move, and whether the merge crosses requesters or companies and so needs confirmation. Repeated source IDs count once. It doesn't check whether a conversation is already merged. Requires the `read` permission.",
  action: "read",
  body: z.object({
    sourceConversationIds: z
      .array(flexibleToTypeIdSchema("conversation"))
      .min(1)
      .max(20)
      .openapi({
        description:
          "IDs of the conversations to merge into the target, 1 to 20. Each accepts the TypeID or its UUID; a repeated ID counts once.",
        example: ["conversation_01m8rzbm5kfqfrqfj1rjzd94ch"],
      }),
    targetConversationId: flexibleToTypeIdSchema("conversation").openapi({
      description:
        "ID of the conversation to merge into. Accepts the TypeID or its UUID.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
  }),
  response: z.object({
    targetConversationId: z.string().openapi({
      description: "ID of the target conversation.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    sourceCount: z.number().openapi({
      description: "Number of distinct source conversations.",
      example: 1,
    }),
    messagesToMove: z.number().openapi({
      description:
        "Number of messages that would move into the target, internal notes and system messages included.",
      example: 7,
    }),
    attachmentsToMove: z.number().openapi({
      description: "Number of files attached to those messages.",
      example: 2,
    }),
    crossRequester: z.boolean().openapi({
      description:
        "Whether any source conversation has a different requester than the target.",
      example: false,
    }),
    crossCompany: z.boolean().openapi({
      description:
        "Whether any source's requester belongs to a different company than the target's requester, both known.",
      example: false,
    }),
    requiresConfirmation: z.boolean().openapi({
      description:
        "Whether the merge needs `confirmCrossRequester` or `confirmCrossCompany`: true when `crossRequester` or `crossCompany` is.",
      example: false,
    }),
  }),
  responseDescription: "Impact preview of the conversation merge",
  errors: {
    400: "A source conversation is the target",
    404: "The target or a source conversation was not found",
  },
  event: { none: "Read-only preview writes nothing" },
  handler: async ({ db, body }) => {
    const target = await findConversation(db, body.targetConversationId);
    const targetCo = await principalCompany(db, target.visitorPrincipalId);
    let crossRequester = false;
    let crossCompany = false;
    let messagesToMove = 0;
    let attachmentsToMove = 0;
    for (const srcId of Array.from(new Set(body.sourceConversationIds))) {
      if (srcId === body.targetConversationId) {
        throw new HTTPException(400, {
          message: "Cannot merge a conversation into itself",
        });
      }
      const src = await findConversation(db, srcId);
      if (src.visitorPrincipalId !== target.visitorPrincipalId) {
        crossRequester = true;
      }
      const srcCo = await principalCompany(db, src.visitorPrincipalId);
      if (srcCo && targetCo && srcCo !== targetCo) crossCompany = true;
      const msgs = await db
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(eq(conversationMessages.conversationId, src.id));
      messagesToMove += msgs.length;
      if (msgs.length) {
        const [countRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(files)
          .where(
            inArray(
              files.messageId,
              msgs.map((m) => m.id),
            ),
          );
        attachmentsToMove += countRow?.count ?? 0;
      }
    }
    return {
      targetConversationId: target.id,
      sourceCount: new Set(body.sourceConversationIds).size,
      messagesToMove,
      attachmentsToMove,
      crossRequester,
      crossCompany,
      requiresConfirmation: crossRequester || crossCompany,
    };
  },
});

const mergeConversations = defineQuillsRoute({
  method: "post",
  path: "/conversations/merge",
  operationId: "mergeQuillsConversations",
  summary:
    "Merge one or more conversations into a target conversation (reversible)",
  description:
    "Merges each source conversation into the target, in request order and in one transaction: when one fails, nothing is merged. For each source, all its messages (internal notes included) move to the target with their attachments; the tags and participants the target lacks are copied; a system message about the merge is added to both conversations, as an internal note unless `notifyRequester` is true; the source is closed with the end reason `merged`; and the target's last-message preview is refreshed. A merge between different requesters, or between requesters of different companies, needs the matching confirmation flag. Each merge can be undone. Requires the `update` permission. Records one `conversation.merged` event for the request.",
  action: "update",
  body: z.object({
    sourceConversationIds: z
      .array(flexibleToTypeIdSchema("conversation"))
      .min(1)
      .max(20)
      .openapi({
        description:
          "IDs of the conversations to merge into the target, 1 to 20. Each accepts the TypeID or its UUID; a repeated ID counts once.",
        example: ["conversation_01m8rzbm5kfqfrqfj1rjzd94ch"],
      }),
    targetConversationId: flexibleToTypeIdSchema("conversation").openapi({
      description:
        "ID of the conversation to merge into. Accepts the TypeID or its UUID. Its status doesn't change.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    confirmCrossRequester: z.boolean().default(false).openapi({
      description: confirmCrossRequester,
      example: false,
    }),
    confirmCrossCompany: z.boolean().default(false).openapi({
      description: confirmCrossCompany,
      example: false,
    }),
    notifyRequester: z.boolean().default(false).openapi({
      description:
        "Whether the merge notices are posted as customer-visible system messages instead of internal notes. Defaults to `false`.",
      example: false,
    }),
  }),
  response: z.object({
    merges: z.array(mergeRecordSchema).openapi({
      description:
        "One merge record per distinct source conversation, in request order.",
    }),
  }),
  responseDescription: "Created reversible conversation merge records",
  errors: {
    400: "A source conversation is the target",
    404: "The target or a source conversation was not found",
    409: "A merge crosses requesters or companies without the confirmation flag, or the target or a source conversation is already merged into another",
  },
  event: ({ body }, result) => ({
    type: "conversation.merged",
    entityType: "support_merge",
    entityId: result.merges[0]!.id,
    payload: {
      targetConversationId: body.targetConversationId,
      count: String(result.merges.length),
    },
  }),
  handler: async ({ db, actor, body }) => {
    const merges = [];
    for (const srcId of Array.from(new Set(body.sourceConversationIds))) {
      merges.push(
        await mergeOneConversation(
          db,
          actor.principalId,
          srcId,
          body.targetConversationId,
          {
            confirmCrossRequester: body.confirmCrossRequester,
            confirmCrossCompany: body.confirmCrossCompany,
            notifyRequester: body.notifyRequester,
          },
        ),
      );
    }
    return { merges };
  },
});

const undoConversationMerge = defineQuillsRoute({
  method: "post",
  path: "/conversations/merges/{mergeId}/undo",
  operationId: "undoQuillsConversationMerge",
  summary:
    "Undo a conversation merge and restore all messages, attachments, and state",
  description:
    "Undoes a conversation merge: the messages it moved go back to the source with their attachments, its two merge notices are deleted, the tags and participants it added to the target are removed, the source's status, end reason, end note and resolved and archived times are restored, and both conversations' last-message previews are refreshed. Messages added to the target after the merge stay there. When the target has since been merged into another conversation, undo that merge first. Requires the `update` permission. Records a `conversation.merge_undone` event.",
  action: "update",
  params: mergeParams,
  response: mergeRecordSchema,
  responseDescription: "The undone merge record",
  errors: {
    404: "No conversation merge record with that ID",
    409: "The merge was already undone, the target conversation has since been merged into another (undo that merge first), or the source is now merged into a different conversation",
  },
  event: ({ params }, result) => ({
    type: "conversation.merge_undone",
    entityType: "support_merge",
    entityId: params.mergeId,
    payload: { sourceId: result.sourceId, targetId: result.targetId },
  }),
  handler: async ({ db, actor, params }) =>
    undoOneConversationMerge(db, actor.principalId, params.mergeId),
});

// --- Ticket Merge Routes ---

async function findTicket(db: Database, ticketId: string, lock = false) {
  const q = db
    .select()
    .from(tickets)
    .where(and(eq(tickets.id, ticketId as never), isNull(tickets.deletedAt)));
  const [row] = lock ? await q.for("update") : await q;
  if (!row) throw new HTTPException(404, { message: "Ticket not found" });
  return row;
}

const previewTicketMerge = defineQuillsRoute({
  method: "post",
  path: "/tickets/merge/preview",
  operationId: "previewQuillsTicketMerge",
  summary: "Preview merging one or more tickets into a target ticket",
  description:
    "Reports what merging the source tickets into the target would do, and changes nothing: how many ticket messages and notes would move, and whether the merge crosses requesters or companies. Repeated source IDs count once. It doesn't check whether a ticket is already merged, and it compares only the tickets' own companies, while the merge also falls back to the requesters' companies. Requires the `read` permission.",
  action: "read",
  body: z.object({
    sourceTicketIds: z
      .array(flexibleToTypeIdSchema("ticket"))
      .min(1)
      .max(20)
      .openapi({
        description:
          "IDs of the tickets to merge into the target, 1 to 20. Each accepts the TypeID or its UUID; a repeated ID counts once.",
        example: ["ticket_01m8rzbm5mfqfrqfjz2v3vzkrh"],
      }),
    targetTicketId: flexibleToTypeIdSchema("ticket").openapi({
      description:
        "ID of the ticket to merge into. Accepts the TypeID or its UUID.",
      example: "ticket_01m8rzbm5kfqfrqfjkzrcv5gtz",
    }),
  }),
  response: z.object({
    targetTicketId: z.string().openapi({
      description: "ID of the target ticket.",
      example: "ticket_01m8rzbm5kfqfrqfjkzrcv5gtz",
    }),
    sourceCount: z.number().openapi({
      description: "Number of distinct source tickets.",
      example: 1,
    }),
    messagesToMove: z.number().openapi({
      description:
        "Number of ticket-scoped messages and notes that would move to the target.",
      example: 4,
    }),
    attachmentsToMove: z.number().openapi({
      description:
        "Number of attachments on source ticket messages that would move to the target.",
      example: 2,
    }),
    crossRequester: z.boolean().openapi({
      description:
        "Whether any source ticket has a different requester than the target, both set.",
      example: false,
    }),
    crossCompany: z.boolean().openapi({
      description:
        "Whether any source ticket's company (or requester's company fallback) differs from the target's, both set.",
      example: false,
    }),
    requiresConfirmation: z.boolean().openapi({
      description:
        "Whether the merge needs `confirmCrossRequester` or `confirmCrossCompany`: true when `crossRequester` or `crossCompany` is.",
      example: false,
    }),
  }),
  responseDescription: "Impact preview of the ticket merge",
  errors: {
    400: "A source ticket is the target",
    404: "The target or a source ticket was not found or is deleted",
  },
  event: { none: "Read-only preview writes nothing" },
  handler: async ({ db, body }) => {
    const target = await findTicket(db, body.targetTicketId);
    const distinctSourceIds = Array.from(new Set(body.sourceTicketIds));
    const sources: Array<Awaited<ReturnType<typeof findTicket>>> = [];
    for (const srcId of distinctSourceIds) {
      if (srcId === body.targetTicketId) {
        throw new HTTPException(400, {
          message: "Cannot merge a ticket into itself",
        });
      }
      sources.push(await findTicket(db, srcId));
    }
    const requesterIds = [
      ...(target.requesterPrincipalId ? [target.requesterPrincipalId] : []),
      ...sources
        .map((s) => s.requesterPrincipalId)
        .filter((id): id is NonNullable<typeof id> => Boolean(id)),
    ];
    const reqCompanies = requesterIds.length
      ? new Map(
          (
            await db
              .select({ id: principal.id, companyId: principal.companyId })
              .from(principal)
              .where(inArray(principal.id, requesterIds))
          ).map((r) => [r.id, r.companyId]),
        )
      : new Map<string, string | null>();
    const targetCompany =
      target.companyId ??
      (target.requesterPrincipalId
        ? (reqCompanies.get(target.requesterPrincipalId) ?? null)
        : null);

    let crossRequester = false;
    let crossCompany = false;
    for (const src of sources) {
      if (
        src.requesterPrincipalId &&
        target.requesterPrincipalId &&
        src.requesterPrincipalId !== target.requesterPrincipalId
      ) {
        crossRequester = true;
      }
      const srcCompany =
        src.companyId ??
        (src.requesterPrincipalId
          ? (reqCompanies.get(src.requesterPrincipalId) ?? null)
          : null);
      if (srcCompany && targetCompany && srcCompany !== targetCompany) {
        crossCompany = true;
      }
    }
    const msgRows = distinctSourceIds.length
      ? await db
          .select({ id: conversationMessages.id })
          .from(conversationMessages)
          .where(inArray(conversationMessages.ticketId, distinctSourceIds))
      : [];
    const messagesToMove = msgRows.length;
    const [attRow] =
      msgRows.length > 0
        ? await db
            .select({ count: sql<number>`count(*)::int` })
            .from(files)
            .where(
              and(
                inArray(
                  files.messageId,
                  msgRows.map((m) => m.id),
                ),
                isNull(files.deletedAt),
              ),
            )
        : [];
    return {
      targetTicketId: target.id,
      sourceCount: distinctSourceIds.length,
      messagesToMove,
      attachmentsToMove: attRow?.count ?? 0,
      crossRequester,
      crossCompany,
      requiresConfirmation: crossRequester || crossCompany,
    };
  },
});

const mergeTickets = defineQuillsRoute({
  method: "post",
  path: "/tickets/merge",
  operationId: "mergeQuillsTickets",
  summary: "Merge one or more tickets into a target ticket (reversible)",
  description:
    "Merges each source ticket into the target, in request order and in one transaction: when one fails, nothing is merged. For each source, its ticket-scoped messages and notes move to the target; its watchers that the target lacks are added; when both are customer tickets linked to different conversations, the source's conversation is merged into the target's (without needing the confirmation flags) unless it's already merged; an internal note about the merge is added to the target; and the source is moved to the first closed status (when the workspace has one), resolved and marked as merged. A merge between different requesters, or different companies (the ticket's company, else its requester's), needs the matching confirmation flag. Each merge can be undone. Requires the `update` permission. Records one `ticket.merged` event for the request.",
  action: "update",
  body: z.object({
    sourceTicketIds: z
      .array(flexibleToTypeIdSchema("ticket"))
      .min(1)
      .max(20)
      .openapi({
        description:
          "IDs of the tickets to merge into the target, 1 to 20. Each accepts the TypeID or its UUID; a repeated ID counts once.",
        example: ["ticket_01m8rzbm5mfqfrqfjz2v3vzkrh"],
      }),
    targetTicketId: flexibleToTypeIdSchema("ticket").openapi({
      description:
        "ID of the ticket to merge into. Accepts the TypeID or its UUID. Its status doesn't change.",
      example: "ticket_01m8rzbm5kfqfrqfjkzrcv5gtz",
    }),
    confirmCrossRequester: z.boolean().default(false).openapi({
      description: confirmCrossRequester,
      example: false,
    }),
    confirmCrossCompany: z.boolean().default(false).openapi({
      description: confirmCrossCompany,
      example: false,
    }),
    notifyRequester: z.boolean().default(false).openapi({
      description:
        "Whether the merge notices in merged linked conversations are posted as customer-visible system messages instead of internal notes. The note on the target ticket is always internal. Defaults to `false`.",
      example: false,
    }),
  }),
  response: z.object({
    merges: z.array(mergeRecordSchema).openapi({
      description:
        "One merge record per distinct source ticket, in request order. Linked conversation merges have their own records and aren't listed.",
    }),
  }),
  responseDescription: "Created reversible ticket merge records",
  errors: {
    400: "A source ticket is the target",
    404: "The target or a source ticket was not found or is deleted",
    409: "A merge crosses requesters or companies without the confirmation flag, the target or a source ticket is already merged, or the target's linked conversation is already merged",
  },
  event: ({ body }, result) => ({
    type: "ticket.merged",
    entityType: "support_merge",
    entityId: result.merges[0]!.id,
    payload: {
      targetTicketId: body.targetTicketId,
      count: String(result.merges.length),
    },
  }),
  handler: async ({ db, actor, body }) => {
    const target = await findTicket(db, body.targetTicketId, true);
    if (target.mergedIntoTicketId) {
      throw new HTTPException(409, {
        message: "Target ticket is already merged",
      });
    }
    // Find a closed status for marking merged source tickets
    const [closedStatus] = await db
      .select({ id: ticketStatuses.id })
      .from(ticketStatuses)
      .where(
        and(
          eq(ticketStatuses.category, "closed"),
          isNull(ticketStatuses.deletedAt),
        ),
      )
      .orderBy(asc(ticketStatuses.position))
      .limit(1);

    // Check target's linked customer conversation (1:1 partial unique index)
    const [targetLink] =
      target.type === "customer"
        ? await db
            .select({ conversationId: ticketConversations.conversationId })
            .from(ticketConversations)
            .where(
              and(
                eq(ticketConversations.ticketId, target.id),
                eq(ticketConversations.ticketType, "customer"),
              ),
            )
            .limit(1)
        : [];

    const merges = [];
    for (const srcId of Array.from(new Set(body.sourceTicketIds))) {
      if (srcId === target.id) {
        throw new HTTPException(400, {
          message: "Cannot merge a ticket into itself",
        });
      }
      const src = await findTicket(db, srcId, true);
      if (src.mergedIntoTicketId) {
        throw new HTTPException(409, {
          message: `Ticket ${src.id} is already merged`,
        });
      }
      const crossRequester =
        Boolean(src.requesterPrincipalId && target.requesterPrincipalId) &&
        src.requesterPrincipalId !== target.requesterPrincipalId;
      const srcCo =
        src.companyId ?? (await principalCompany(db, src.requesterPrincipalId));
      const targetCo =
        target.companyId ??
        (await principalCompany(db, target.requesterPrincipalId));
      const crossCompany = Boolean(srcCo && targetCo) && srcCo !== targetCo;
      if (crossRequester && !body.confirmCrossRequester) {
        throw new HTTPException(409, {
          message:
            "Tickets belong to different requesters; set confirmCrossRequester=true to confirm",
        });
      }
      if (crossCompany && !body.confirmCrossCompany) {
        throw new HTTPException(409, {
          message:
            "Tickets belong to different companies; set confirmCrossCompany=true to confirm",
        });
      }

      // Move ticket-scoped notes/messages to target ticket
      const movedMsgs = await db
        .update(conversationMessages)
        .set({ ticketId: target.id })
        .where(eq(conversationMessages.ticketId, src.id))
        .returning({ id: conversationMessages.id });

      // Copy watchers
      const srcWatchers = await db
        .select({ principalId: ticketSubscriptions.principalId })
        .from(ticketSubscriptions)
        .where(eq(ticketSubscriptions.ticketId, src.id));
      const targetWatchers = new Set(
        (
          await db
            .select({ principalId: ticketSubscriptions.principalId })
            .from(ticketSubscriptions)
            .where(eq(ticketSubscriptions.ticketId, target.id))
        ).map((r) => r.principalId),
      );
      const addedParticipantIds: string[] = [];
      for (const { principalId } of srcWatchers) {
        if (!targetWatchers.has(principalId)) {
          await db
            .insert(ticketSubscriptions)
            .values({ ticketId: target.id, principalId, reason: "manual" })
            .onConflictDoNothing();
          addedParticipantIds.push(principalId);
        }
      }

      // If BOTH source and target are customer tickets with linked customer conversations, merge them cleanly.
      let linkedConversationMergeId: string | null = null;
      const [srcLink] =
        src.type === "customer" && targetLink
          ? await db
              .select({ conversationId: ticketConversations.conversationId })
              .from(ticketConversations)
              .where(
                and(
                  eq(ticketConversations.ticketId, src.id),
                  eq(ticketConversations.ticketType, "customer"),
                ),
              )
              .limit(1)
          : [];
      if (
        srcLink &&
        targetLink &&
        srcLink.conversationId !== targetLink.conversationId
      ) {
        const [srcConvState] = await db
          .select({ mergedInto: conversations.mergedIntoConversationId })
          .from(conversations)
          .where(eq(conversations.id, srcLink.conversationId))
          .limit(1);
        if (!srcConvState?.mergedInto) {
          const convMerge = await mergeOneConversation(
            db,
            actor.principalId,
            srcLink.conversationId,
            targetLink.conversationId,
            {
              confirmCrossRequester: true,
              confirmCrossCompany: true,
              notifyRequester: body.notifyRequester,
            },
          );
          linkedConversationMergeId = convMerge.id;
        }
      }

      const [targetNotice] = await db
        .insert(conversationMessages)
        .values({
          ticketId: target.id,
          principalId: null,
          senderType: "system",
          isInternal: true,
          content: `Merged ticket #${src.number} (${src.id}) into this ticket.`,
        })
        .returning({ id: conversationMessages.id });

      const reparentedWorkItemLinks = await reparentWorkItemLinks(
        db,
        "ticket",
        src.id,
        target.id,
      );

      const now = new Date();
      const snapshot: SupportMergeSnapshot = {
        movedMessageIds: movedMsgs.map((m) => m.id),
        addedParticipantIds,
        targetNoticeMessageId: targetNotice?.id ?? null,
        sourceBefore: {
          status: "active",
          statusId: src.statusId,
          resolvedAt: src.resolvedAt?.toISOString() ?? null,
        },
        linkedConversationMergeId,
        reparentedWorkItemLinks,
      };

      await db
        .update(tickets)
        .set({
          ...(closedStatus && { statusId: closedStatus.id }),
          resolvedAt: now,
          mergedIntoTicketId: target.id,
          mergedAt: now,
          updatedAt: now,
        })
        .where(eq(tickets.id, src.id));

      const [record] = await db
        .insert(supportMergeRecords)
        .values({
          entityKind: "ticket",
          sourceId: src.id,
          targetId: target.id,
          crossRequester,
          crossCompany,
          notifyRequester: body.notifyRequester,
          mergedByPrincipalId: actor.principalId as never,
          snapshot,
        })
        .returning({
          id: supportMergeRecords.id,
          entityKind: supportMergeRecords.entityKind,
          sourceId: supportMergeRecords.sourceId,
          targetId: supportMergeRecords.targetId,
          crossRequester: supportMergeRecords.crossRequester,
          crossCompany: supportMergeRecords.crossCompany,
          notifyRequester: supportMergeRecords.notifyRequester,
          mergedByPrincipalId: supportMergeRecords.mergedByPrincipalId,
          undoneAt: supportMergeRecords.undoneAt,
          undoneByPrincipalId: supportMergeRecords.undoneByPrincipalId,
          createdAt: supportMergeRecords.createdAt,
        });
      merges.push(record!);
    }

    return { merges };
  },
});

const undoTicketMerge = defineQuillsRoute({
  method: "post",
  path: "/tickets/merges/{mergeId}/undo",
  operationId: "undoQuillsTicketMerge",
  summary:
    "Undo a ticket merge and restore messages, linked conversation, and state",
  description:
    "Undoes a ticket merge: the messages and notes it moved go back to the source, its merge note is deleted, the watchers it added to the target are removed, the linked conversation merge it made is undone when it's still in place, and the source's status and resolved time are restored. Messages added to the target after the merge stay there. When the target has since been merged into another ticket, undo that merge first. Requires the `update` permission. Records a `ticket.merge_undone` event.",
  action: "update",
  params: mergeParams,
  response: mergeRecordSchema,
  responseDescription: "The undone ticket merge record",
  errors: {
    404: "No ticket merge record with that ID",
    409: "The merge was already undone, the target ticket has since been merged into another (undo that merge first), the source is now merged into a different ticket, or the linked conversation merge can't be undone",
  },
  event: ({ params }, result) => ({
    type: "ticket.merge_undone",
    entityType: "support_merge",
    entityId: params.mergeId,
    payload: { sourceId: result.sourceId, targetId: result.targetId },
  }),
  handler: async ({ db, actor, params }) => {
    const row = await loadLockedTicketMerge(db, params.mergeId);
    await assertTicketUndoSafe(db, row.sourceId, row.targetId);
    await restoreTicketMergeSnapshot(db, actor.principalId, row);
    const [updated] = await db
      .update(supportMergeRecords)
      .set({
        undoneAt: new Date(),
        undoneByPrincipalId: actor.principalId as never,
      })
      .where(eq(supportMergeRecords.id, row.id))
      .returning(MERGE_RECORD_COLUMNS);
    return updated!;
  },
});

const MERGE_RECORD_COLUMNS = {
  id: supportMergeRecords.id,
  entityKind: supportMergeRecords.entityKind,
  sourceId: supportMergeRecords.sourceId,
  targetId: supportMergeRecords.targetId,
  crossRequester: supportMergeRecords.crossRequester,
  crossCompany: supportMergeRecords.crossCompany,
  notifyRequester: supportMergeRecords.notifyRequester,
  mergedByPrincipalId: supportMergeRecords.mergedByPrincipalId,
  undoneAt: supportMergeRecords.undoneAt,
  undoneByPrincipalId: supportMergeRecords.undoneByPrincipalId,
  createdAt: supportMergeRecords.createdAt,
};

async function loadLockedTicketMerge(db: Database, mergeId: string) {
  const [row] = await db
    .select()
    .from(supportMergeRecords)
    .where(
      and(
        eq(supportMergeRecords.id, mergeId as never),
        eq(supportMergeRecords.entityKind, "ticket"),
      ),
    )
    .for("update");
  if (!row) throw new HTTPException(404, { message: "Merge record not found" });
  if (row.undoneAt) {
    throw new HTTPException(409, { message: "Merge was already undone" });
  }
  return row;
}

async function assertTicketUndoSafe(
  db: Database,
  sourceId: string,
  targetId: string,
) {
  const lockedIds = [sourceId, targetId].sort();
  const lockedTickets = await db
    .select({ id: tickets.id, mergedInto: tickets.mergedIntoTicketId })
    .from(tickets)
    .where(inArray(tickets.id, lockedIds as never[]))
    .orderBy(tickets.id)
    .for("update");
  const targetTicket = lockedTickets.find((t) => t.id === targetId);
  const sourceTicket = lockedTickets.find((t) => t.id === sourceId);
  if (targetTicket?.mergedInto) {
    throw new HTTPException(409, {
      message: "Undo the later merge on the target ticket first",
    });
  }
  if (sourceTicket?.mergedInto && sourceTicket.mergedInto !== targetId) {
    throw new HTTPException(409, {
      message: "Source ticket is now merged into a different target",
    });
  }
}

async function restoreTicketMergeSnapshot(
  db: Database,
  principalId: string,
  row: typeof supportMergeRecords.$inferSelect,
) {
  const snap = row.snapshot;
  if (snap.movedMessageIds.length) {
    await db
      .update(conversationMessages)
      .set({ ticketId: row.sourceId as never })
      .where(
        and(
          eq(conversationMessages.ticketId, row.targetId as never),
          inArray(conversationMessages.id, snap.movedMessageIds as never[]),
        ),
      );
  }
  if (snap.targetNoticeMessageId) {
    await db
      .delete(conversationMessages)
      .where(eq(conversationMessages.id, snap.targetNoticeMessageId as never));
  }
  if (snap.addedParticipantIds?.length) {
    await db
      .delete(ticketSubscriptions)
      .where(
        and(
          eq(ticketSubscriptions.ticketId, row.targetId as never),
          inArray(
            ticketSubscriptions.principalId,
            snap.addedParticipantIds as never[],
          ),
        ),
      );
  }
  await restoreTicketMergeLinkedState(db, principalId, row);
}

async function restoreTicketMergeLinkedState(
  db: Database,
  principalId: string,
  row: typeof supportMergeRecords.$inferSelect,
) {
  const snap = row.snapshot;
  if (snap.linkedConversationMergeId) {
    const [linkedMerge] = await db
      .select({ undoneAt: supportMergeRecords.undoneAt })
      .from(supportMergeRecords)
      .where(eq(supportMergeRecords.id, snap.linkedConversationMergeId))
      .limit(1);
    if (linkedMerge && !linkedMerge.undoneAt) {
      await undoOneConversationMerge(
        db,
        principalId as never,
        snap.linkedConversationMergeId,
      );
    }
  }
  if (snap.reparentedWorkItemLinks?.length) {
    await restoreReparentedLinks(
      db,
      "ticket",
      row.sourceId,
      row.targetId,
      snap.reparentedWorkItemLinks as ReparentedLinkRecord[],
    );
  }
  await db
    .update(tickets)
    .set({
      ...(snap.sourceBefore.statusId && {
        statusId: snap.sourceBefore.statusId as never,
      }),
      resolvedAt: snap.sourceBefore.resolvedAt
        ? new Date(snap.sourceBefore.resolvedAt)
        : null,
      mergedIntoTicketId: null,
      mergedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(tickets.id, row.sourceId as never));
}

const listConversationMerges = defineQuillsRoute({
  method: "get",
  path: "/conversations/merges",
  operationId: "listQuillsConversationMerges",
  summary: "List recent conversation merges in the workspace",
  description:
    "Returns up to 50 recent conversation merge records, newest first, so teammates can inspect or undo reversible merges. Requires the `read` permission.",
  action: "read",
  response: z.object({
    items: z.array(mergeRecordSchema),
  }),
  responseDescription: "Recent conversation merge records",
  handler: async ({ db, actor }) => {
    const raw = await db
      .select(MERGE_RECORD_COLUMNS)
      .from(supportMergeRecords)
      .where(eq(supportMergeRecords.entityKind, "conversation"))
      .orderBy(desc(supportMergeRecords.createdAt))
      .limit(100);
    if (raw.length === 0) return { items: [] };
    const convIds = Array.from(
      new Set(raw.flatMap((r) => [r.sourceId, r.targetId])),
    );
    const visibleRows = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          inArray(conversations.id, convIds as never[]),
          conversationVisibilitySql(actor.principalId),
        ),
      );
    const visibleSet = new Set<string>(visibleRows.map((r) => r.id));
    return {
      items: raw
        .filter((r) => visibleSet.has(r.sourceId) && visibleSet.has(r.targetId))
        .slice(0, 50),
    };
  },
});

const listTicketMerges = defineQuillsRoute({
  method: "get",
  path: "/tickets/merges",
  operationId: "listQuillsTicketMerges",
  summary: "List recent ticket merges in the workspace",
  description:
    "Returns up to 50 recent ticket merge records, newest first, so teammates can inspect or undo reversible merges. Requires the `read` permission.",
  action: "read",
  response: z.object({
    items: z.array(mergeRecordSchema),
  }),
  responseDescription: "Recent ticket merge records",
  handler: async ({ db }) => {
    const items = await db
      .select({
        id: supportMergeRecords.id,
        entityKind: supportMergeRecords.entityKind,
        sourceId: supportMergeRecords.sourceId,
        targetId: supportMergeRecords.targetId,
        crossRequester: supportMergeRecords.crossRequester,
        crossCompany: supportMergeRecords.crossCompany,
        notifyRequester: supportMergeRecords.notifyRequester,
        mergedByPrincipalId: supportMergeRecords.mergedByPrincipalId,
        undoneAt: supportMergeRecords.undoneAt,
        undoneByPrincipalId: supportMergeRecords.undoneByPrincipalId,
        createdAt: supportMergeRecords.createdAt,
      })
      .from(supportMergeRecords)
      .where(eq(supportMergeRecords.entityKind, "ticket"))
      .orderBy(desc(supportMergeRecords.createdAt))
      .limit(50);
    return { items };
  },
});

export const conversationMergeRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listConversationMerges)
  .openapi(...previewConversationMerge)
  .openapi(...mergeConversations)
  .openapi(...undoConversationMerge);

export const ticketMergeRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listTicketMerges)
  .openapi(...previewTicketMerge)
  .openapi(...mergeTickets)
  .openapi(...undoTicketMerge);
