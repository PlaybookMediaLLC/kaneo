// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { ConversationId } from "@kaneo/ids";
import { inArray, sql } from "drizzle-orm";
import {
  conversationDraftFiles,
  conversationDrafts,
} from "../../database/quills/schema/email-mailboxes";
import { files } from "../../database/quills/schema/files";
import type { Database } from "../framework/define-route";

async function deleteConversationDraftsAndFiles(
  tx: Database,
  conversationIds: readonly ConversationId[],
): Promise<void> {
  if (conversationIds.length === 0) return;
  const draftRows = await tx
    .select({ id: conversationDrafts.id })
    .from(conversationDrafts)
    .where(inArray(conversationDrafts.conversationId, [...conversationIds]));
  if (draftRows.length === 0) return;
  const draftIds = draftRows.map((d) => d.id);
  const linked = await tx
    .select({ fileId: conversationDraftFiles.fileId })
    .from(conversationDraftFiles)
    .where(inArray(conversationDraftFiles.draftId, draftIds));
  if (linked.length > 0) {
    await tx.delete(files).where(
      inArray(
        files.id,
        linked.map((l) => l.fileId),
      ),
    );
  }
  await tx
    .delete(conversationDrafts)
    .where(inArray(conversationDrafts.id, draftIds));
}

/**
 * Deletes customer drafts (and their attached file rows so storage cleanup runs)
 * and scrubs erased customer email addresses from `conversation_messages.metadata.{to,cc,bcc}`
 * and `conversation_drafts.{to,cc,bcc}_addresses` across all workspace threads (#301).
 */
export async function scrubCustomerMailboxData(
  tx: Database,
  conversationIds: readonly ConversationId[],
  emails: readonly string[],
): Promise<void> {
  await deleteConversationDraftsAndFiles(tx, conversationIds);
  if (emails.length === 0) return;

  const emailArr = sql`ARRAY[${sql.join(
    emails.map((e) => sql`${e}`),
    sql`, `,
  )}]::text[]`;
  await tx.execute(sql`
    UPDATE quills.conversation_messages
    SET metadata = jsonb_set(metadata, '{to}', coalesce((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(metadata->'to') v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb), false)
    WHERE metadata IS NOT NULL AND jsonb_typeof(metadata->'to') = 'array'
      AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(metadata->'to') v WHERE lower(v) = ANY(${emailArr}))
  `);
  await tx.execute(sql`
    UPDATE quills.conversation_messages
    SET metadata = jsonb_set(metadata, '{cc}', coalesce((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(metadata->'cc') v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb), false)
    WHERE metadata IS NOT NULL AND jsonb_typeof(metadata->'cc') = 'array'
      AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(metadata->'cc') v WHERE lower(v) = ANY(${emailArr}))
  `);
  await tx.execute(sql`
    UPDATE quills.conversation_messages
    SET metadata = jsonb_set(metadata, '{bcc}', coalesce((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(metadata->'bcc') v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb), false)
    WHERE metadata IS NOT NULL AND jsonb_typeof(metadata->'bcc') = 'array'
      AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(metadata->'bcc') v WHERE lower(v) = ANY(${emailArr}))
  `);
  await tx.execute(sql`
    UPDATE quills.conversation_drafts
    SET
      to_addresses = COALESCE((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(to_addresses) AS v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb),
      cc_addresses = COALESCE((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(cc_addresses) AS v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb),
      bcc_addresses = COALESCE((SELECT jsonb_agg(v) FROM jsonb_array_elements_text(bcc_addresses) AS v WHERE lower(v) <> ALL(${emailArr})), '[]'::jsonb),
      updated_at = now()
    WHERE
      (jsonb_typeof(to_addresses) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(to_addresses) AS v WHERE lower(v) = ANY(${emailArr})))
      OR (jsonb_typeof(cc_addresses) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(cc_addresses) AS v WHERE lower(v) = ANY(${emailArr})))
      OR (jsonb_typeof(bcc_addresses) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(bcc_addresses) AS v WHERE lower(v) = ANY(${emailArr})))
  `);
}
