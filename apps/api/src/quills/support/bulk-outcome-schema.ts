import { z } from "../../openapi";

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
