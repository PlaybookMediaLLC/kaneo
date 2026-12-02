import { and, desc, eq, isNull } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { defineQuillsRoute } from "../framework/define-route";
import { conversationParams, findConversation } from "./conversation-model";

// "Already provided" draft check (#309): prevents teammates from asking a customer to repeat
// details (email, order/invoice ID, URL, error code, browser/OS) they already shared earlier.

export type FactKind =
  | "email"
  | "order_or_invoice_id"
  | "url"
  | "error_code"
  | "browser_or_os";

export interface ProvidedFact {
  kind: FactKind;
  value: string;
  messageId: string;
  snippet: string;
}

export interface DraftWarning {
  kind: FactKind;
  message: string;
  alreadyProvidedInMessageId: string;
  snippet: string;
}

const FACT_EXTRACTORS: Array<{ kind: FactKind; pattern: RegExp }> = [
  {
    kind: "email",
    pattern: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
  },
  {
    kind: "order_or_invoice_id",
    pattern:
      /\b(?:ord|order|inv|invoice|sub|acct|account)(?:[-_#\s]+#?|(?=\d))(?=[a-z0-9-]*\d)[a-z0-9-]{3,24}\b/i,
  },
  {
    kind: "url",
    pattern: /https?:\/\/[^\s<>]{4,200}/i,
  },
  {
    kind: "error_code",
    pattern:
      /\b(?:err(?:or)?[-_\s]?\d{3,6}|http\s?[45]\d{2}|[45]\d{2}\s+(?:error|bad|forbidden|timeout|unauthorized))\b/i,
  },
  {
    kind: "browser_or_os",
    pattern:
      /\b(?:chrome|firefox|safari|edge|ios|android|macos|windows\s?\d*|ubuntu|linux)\b/i,
  },
];

const DRAFT_ASK_PATTERNS: Array<{
  kind: FactKind;
  pattern: RegExp;
  label: string;
}> = [
  {
    kind: "email",
    pattern:
      /\b(?:what(?:'s| is)\s+your\s+email|share\s+your\s+email|provide\s+your\s+email|which\s+email)\b/i,
    label: "email address",
  },
  {
    kind: "order_or_invoice_id",
    pattern:
      /\b(?:order\s*(?:id|number|#)|invoice\s*(?:id|number|#)|account\s*(?:id|number))\b/i,
    label: "order/invoice/account ID",
  },
  {
    kind: "url",
    pattern:
      /\b(?:which\s+(?:url|page|link)|share\s+the\s+(?:url|link)|send\s+the\s+(?:url|link))\b/i,
    label: "page URL",
  },
  {
    kind: "error_code",
    pattern: /\b(?:what\s+error|which\s+error|error\s+(?:code|message))\b/i,
    label: "error code",
  },
  {
    kind: "browser_or_os",
    pattern:
      /\b(?:which\s+browser|what\s+browser|which\s+(?:os|operating\s+system|device))\b/i,
    label: "browser or OS",
  },
];

/** Extracts concrete facts already shared by the customer in a list of visitor messages. */
export function extractProvidedFacts(
  messages: ReadonlyArray<{ id: string; content: string }>,
): ProvidedFact[] {
  const found = new Map<FactKind, ProvidedFact>();
  for (const msg of messages) {
    for (const { kind, pattern } of FACT_EXTRACTORS) {
      if (found.has(kind)) continue;
      const match = pattern.exec(msg.content);
      if (match) {
        found.set(kind, {
          kind,
          value: match[0],
          messageId: msg.id,
          snippet: msg.content.slice(0, 140),
        });
      }
    }
  }
  return [...found.values()];
}

/** Checks a teammate's draft text against already-provided facts and returns duplicate-ask warnings. */
export function checkDraftAgainstFacts(
  draft: string,
  facts: readonly ProvidedFact[],
): DraftWarning[] {
  const byKind = new Map(facts.map((f) => [f.kind, f]));
  const warnings: DraftWarning[] = [];
  for (const ask of DRAFT_ASK_PATTERNS) {
    const fact = byKind.get(ask.kind);
    if (!fact) continue;
    if (ask.pattern.test(draft)) {
      warnings.push({
        kind: ask.kind,
        message: `Customer already provided their ${ask.label} (${fact.value})`,
        alreadyProvidedInMessageId: fact.messageId,
        snippet: fact.snippet,
      });
    }
  }
  return warnings;
}

const checkDraft = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/check-draft",
  operationId: "checkQuillsConversationDraft",
  summary: "Check a draft for details the customer already gave",
  description:
    "Checks a teammate's reply draft for questions about details the customer already shared, so the teammate doesn't ask again. Scans the customer's latest 50 messages (not deleted) for an email address, an order, invoice or account reference, a URL, an error code and a browser or operating system, keeping the earliest match of each kind. A warning is returned when the draft asks for one of those details and a match exists. Pattern matching on English phrasing only; no AI is involved. Writes nothing. Requires the `read` permission.",
  action: "read",
  params: conversationParams,
  body: z.object({
    draft: z.string().trim().min(1).max(10_000).openapi({
      description:
        "Reply draft to check, as plain text. Trimmed; 1 to 10,000 characters.",
      example:
        "Thanks for reaching out! What's your email so I can look up the account?",
    }),
  }),
  response: z.object({
    warnings: z
      .array(
        z.object({
          kind: z
            .enum([
              "email",
              "order_or_invoice_id",
              "url",
              "error_code",
              "browser_or_os",
            ])
            .openapi({
              description:
                "Kind of detail the draft asks for again. `email`: an email address. `order_or_invoice_id`: an order, invoice, subscription or account reference. `url`: a web address. `error_code`: an error code or HTTP error status. `browser_or_os`: a browser or operating system name.",
              example: "email",
            }),
          message: z.string().openapi({
            description:
              "Readable warning that names the detail and its value.",
            example:
              "Customer already provided their email address (dana@example.com)",
          }),
          alreadyProvidedInMessageId: z.string().openapi({
            description: "ID of the customer message the detail was found in.",
            example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
          }),
          snippet: z.string().openapi({
            description: "First 140 characters of that message.",
            example:
              "Hi, I'm dana@example.com and I can't sign in since this morning.",
          }),
        }),
      )
      .openapi({
        description:
          "One warning per kind of detail that the draft asks for and the customer already gave. Empty when there's none.",
      }),
    providedFacts: z
      .array(
        z.object({
          kind: z
            .enum([
              "email",
              "order_or_invoice_id",
              "url",
              "error_code",
              "browser_or_os",
            ])
            .openapi({
              description:
                "Kind of detail. `email`: an email address. `order_or_invoice_id`: an order, invoice, subscription or account reference. `url`: a web address. `error_code`: an error code or HTTP error status. `browser_or_os`: a browser or operating system name.",
              example: "email",
            }),
          value: z.string().openapi({
            description: "The detail as it appears in the message.",
            example: "dana@example.com",
          }),
          messageId: z.string().openapi({
            description: "ID of the customer message the detail was found in.",
            example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
          }),
          snippet: z.string().openapi({
            description: "First 140 characters of that message.",
            example:
              "Hi, I'm dana@example.com and I can't sign in since this morning.",
          }),
        }),
      )
      .openapi({
        description:
          "Details found in the customer's messages, at most one per kind, whether or not the draft asks for them.",
      }),
  }),
  responseDescription:
    "Repeat-question warnings and the details the customer already gave",
  errors: { 404: "The conversation doesn't exist in this workspace" },
  event: { none: "Read-only draft inspection writes nothing" },
  handler: async ({ db, params, body }) => {
    const conv = await findConversation(db, params.conversationId);
    const visitorMessages = await db
      .select({
        id: conversationMessages.id,
        content: conversationMessages.content,
      })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, conv.id),
          eq(conversationMessages.senderType, "visitor"),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(desc(conversationMessages.createdAt))
      .limit(50);
    const providedFacts = extractProvidedFacts([...visitorMessages].reverse());
    const warnings = checkDraftAgainstFacts(body.draft, providedFacts);
    return { warnings, providedFacts };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...checkDraft,
);
