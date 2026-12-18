// Zod request and response schemas, with their OpenAPI metadata, for the assistant pending-action routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { ASSISTANT_PENDING_ACTION_STATUSES } from "../../database/quills/schema/assistant-pending-actions";
import { webhookEvent } from "../framework/webhook-config";

export const params = z.object({
  actionId: flexibleToTypeIdSchema("assistant_action").openapi({
    description: "The proposed action's ID (TypeID or UUID)",
    example: "assistant_action_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const previewValueSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .nullable();
const previewDiffSchema = z
  .object({
    targetType: z.enum(["conversation", "ticket", "connector"]).openapi({
      description: "The kind of record that the action changes",
      example: "conversation",
    }),
    targetId: z.string().nullable().openapi({
      description: "The changed record's ID. Null when the tool names none.",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
    fields: z
      .array(
        z.object({
          field: z.string().openapi({
            description: "The field that changes",
            example: "status",
          }),
          before: previewValueSchema.openapi({
            description: "The field's value now. Null: empty or unknown.",
            example: "open",
          }),
          after: previewValueSchema.openapi({
            description: "The value that the action would set. Null: cleared.",
            example: "closed",
          }),
        }),
      )
      .openapi({ description: "Field-by-field changes the action would make" }),
    recordCount: z.number().int().openapi({
      description: "How many records the action changes",
      example: 1,
    }),
  })
  .nullable()
  .openapi({
    description:
      "Preview of what the action would change, for the approver. Null when the tool provides no preview.",
  });
export const actionSchema = z.object({
  id: z.string().openapi({
    description: "The proposed action's ID",
    example: "assistant_action_01m8rxfrbhfzr9r837k90wcggm",
  }),
  toolName: z.string().openapi({
    description: "The write tool or connector tool that the action runs",
    example: "set_conversation_status",
  }),
  summary: z.string().openapi({
    description:
      "One-line description of the action, written when it was proposed",
    example: "Close the conversation",
  }),
  args: z
    .array(
      z.object({
        key: z.string().openapi({
          description: "Argument name",
          example: "status",
        }),
        value: z.string().openapi({
          description: "Redacted argument value, as a string",
          example: "closed",
        }),
      }),
    )
    .optional()
    .openapi({
      description:
        "Redacted proposed tool arguments shown on the approval card alongside previewDiff.",
    }),
  previewDiff: previewDiffSchema,
  procedureId: z.string().nullable().openapi({
    description:
      "The skill whose tool allowlist was in force when the action was proposed. Null: none.",
    example: "skill_01m8rxfrbhfzr9r837k90wcggm",
  }),
  originRole: z.string().openapi({
    description:
      "The assistant role that proposed the action, for example customer_support, copilot_qa or workspace_assistant",
    example: "copilot_qa",
  }),
  status: z.enum(ASSISTANT_PENDING_ACTION_STATUSES).openapi({
    description:
      "proposed: awaiting a decision. approved: approved connector action that a worker runs next. rejected: a teammate rejected it. expired: no decision before expiresAt. executed: the change was made. failed: the worker's connector call failed.",
    example: "proposed",
  }),
  conversationId: z.string().nullable().openapi({
    description:
      "The conversation that the action belongs to. Exactly one of conversationId and ticketId is set.",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  ticketId: z.string().nullable().openapi({
    description:
      "The ticket that the action belongs to. Exactly one of conversationId and ticketId is set.",
    example: null,
  }),
  requestedById: z.string().nullable().openapi({
    description:
      "The principal that filed the proposal: an API key's service principal, the assistant, or the teammate asking in the app. Null when not recorded.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  decidedById: z.string().nullable().openapi({
    description:
      "The principal that approved or rejected the action. Null until decided.",
    example: null,
  }),
  error: z.string().nullable().openapi({
    description: "Why a run failed. Null unless the action failed.",
    example: null,
  }),
  proposedAt: responseTimestamp.openapi({
    description: "When the assistant proposed the action",
    example: "2026-11-30T14:05:00.000Z",
  }),
  expiresAt: responseTimestamp.openapi({
    description: "When the proposal expires if nobody decides it",
    example: "2026-11-30T14:20:00.000Z",
  }),
  decidedAt: nullableResponseTimestamp.openapi({
    description:
      "When the action was approved or rejected. Null until decided.",
    example: null,
  }),
  executedAt: nullableResponseTimestamp.openapi({
    description: "When the change was made. Null until executed.",
    example: null,
  }),
});
export const listQuery = z.object({
  status: z.enum(ASSISTANT_PENDING_ACTION_STATUSES).optional().openapi({
    description: "Only actions in this status. Omit for every status.",
    example: "proposed",
  }),
  conversationId: flexibleToTypeIdSchema("conversation").optional().openapi({
    description: "Only actions on this conversation (TypeID or UUID)",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  ticketId: flexibleToTypeIdSchema("ticket").optional().openapi({
    description: "Only actions on this ticket (TypeID or UUID)",
    example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
  limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
    description: "Maximum number of actions to return. Default: 50.",
    example: 50,
  }),
});

export const changeSchema = z
  .object({
    type: webhookEvent.openapi({
      description: "The change event recorded for the approved action",
      example: "conversation.status_changed",
    }),
    entityType: z.enum(["conversation", "conversation_message"]).openapi({
      description: "The kind of record that changed",
      example: "conversation",
    }),
    entityId: z.string().openapi({
      description: "The changed record's ID",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
    payload: z
      .array(
        z.object({
          key: z.string().openapi({
            description: "Payload key",
            example: "status",
          }),
          value: z.string().openapi({
            description: "Payload value, as a string",
            example: "closed",
          }),
        }),
      )
      .openapi({
        description: "The change event's payload, as key/value pairs",
      }),
  })
  .openapi({
    description:
      "The change that a built-in tool made. Null for a connector action, a rejection, or a tool that found nothing to change.",
  });

export const decisionBody = z.object({
  decision: z.enum(["approve", "reject"]).openapi({
    description: "approve: run the action. reject: discard it.",
    example: "approve",
  }),
  approvalToken: z.string().min(1).max(256).optional().openapi({
    description:
      "Single-use approval token issued with the proposal. Required when the action has one; must be omitted when it has none.",
    example: "9f2c4e1ab07d5f3e8c6b2a194d0e7f5a3c8b1d6e2f9a4c07",
  }),
  reason: z.string().trim().max(500).optional().openapi({
    description:
      "Why the action was rejected, stored with a rejection. Ignored on approval.",
    example: "The customer already confirmed the fix.",
  }),
});

const SECRET_ARG_KEY_RE =
  /(secret|token|password|passwd|passphrase|api[_-]?key|private[_-]?key|access[_-]?key|signing[_-]?key|authorization|bearer|cookie|credential)/i;

export function isSecretArgKey(key: string): boolean {
  return SECRET_ARG_KEY_RE.test(key);
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_ARG_KEY_RE.test(key)
      ? "[REDACTED]"
      : redactValue(entry, depth + 1);
  }
  return out;
}

export function redactApprovalArgs(
  raw: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  return redactValue(raw, 0) as Record<string, unknown>;
}

export function redactApprovalArgEntries(
  raw: Record<string, unknown> | null | undefined,
): Array<{ key: string; value: string }> {
  const redacted = redactApprovalArgs(raw);
  return Object.entries(redacted).map(([key, value]) => ({
    key,
    value: typeof value === "string" ? value : (JSON.stringify(value) ?? ""),
  }));
}

export function redactPreviewDiff<
  T extends {
    fields?: Array<{ field: string; before: unknown; after: unknown }>;
  } | null,
>(diff: T): T {
  if (!diff || !Array.isArray(diff.fields)) return diff;
  return {
    ...diff,
    fields: diff.fields.map((item) =>
      SECRET_ARG_KEY_RE.test(item.field)
        ? {
            ...item,
            before: item.before == null ? item.before : "[REDACTED]",
            after: item.after == null ? item.after : "[REDACTED]",
          }
        : item,
    ),
  };
}
