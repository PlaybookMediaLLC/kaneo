import { z } from "../../openapi";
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

export const bulkOutcome = z.object({
  action: z.string().openapi({
    description: "The action that was applied: `action.type` from the request.",
    example: "close",
  }),
  firstId: z.string().openapi({
    description:
      "First requested ID. In partial mode the event names a changed conversation.",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
  count: z.number().openapi({
    description: "Number of conversations in the request.",
    example: 2,
  }),
  failures: z
    .array(
      z.object({
        id: z.string().openapi({
          description:
            "ID of an authorized conversation skipped before mutation.",
        }),
        reason: z.enum(["required_attributes", "not_spam"]).openapi({
          description:
            "Business condition that prevents this requested change.",
        }),
      }),
    )
    .max(100)
    .optional()
    .openapi({
      description:
        "Present only with allowPartial. IDs absent from both failures and changedIds were already in the requested state.",
    }),
  changedIds: z.array(z.string()).openapi({
    description:
      "IDs of the conversations the action changed, in ascending ID order. Conversations already in the target state are left out.",
    example: ["conversation_01m8rxv9wze05sk3mc2x5ss7d8"],
  }),
});
