import type { Database } from "../framework/define-route";
import { conflict, type Conversation } from "./conversation-model";
import {
  missingCloseAttributes,
  requiredCloseAttributes,
} from "./conversation-ops";

export async function blockedChanges(
  db: Database,
  rows: Conversation[],
  type: string,
  partial: boolean,
) {
  if (type === "restore_spam") {
    const blocked = rows.filter((row) => row.endReason !== "spam");
    if (blocked.length && !partial)
      throw conflict("The conversation is not marked as spam");
    return blocked.map((row) => ({ id: row.id, reason: "not_spam" as const }));
  }
  if (type !== "close") return [];
  const required = await requiredCloseAttributes(db);
  return rows.flatMap((row) => {
    if (row.status === "closed") return [];
    const missing = missingCloseAttributes(row, required);
    if (!missing.length) return [];
    if (!partial)
      throw conflict(
        "Missing required attributes: " +
          missing.map((a) => a.label).join(", "),
      );
    return [{ id: row.id, reason: "required_attributes" as const }];
  });
}
