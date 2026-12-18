// Response schemas of a teammate conversation (list item, detail, attributes), with their OpenAPI metadata.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { ASSISTANT_INVOLVEMENT_STATUSES } from "../../database/quills/schema/assistant";
import { conversations } from "../../database/quills/schema/conversation";

export const statuses = conversations.status.enumValues;
export const priorities = conversations.priority.enumValues;
const tagRef = z.object({
  id: z.string().openapi({
    description: "Conversation tag ID.",
    example: "conversation_tag_01m8rxv9wze05sk3nrfb1dvz76",
  }),
  name: z.string().openapi({
    description: "Tag name.",
    example: "Billing",
  }),
  color: z.string().openapi({
    description: "Tag color as a hex code.",
    example: "#6b7280",
  }),
});
export const conversationItem = z.object({
  assistantStatus: z
    .enum(ASSISTANT_INVOLVEMENT_STATUSES)
    .nullable()
    .optional()
    .openapi({
      description:
        "Latest AI involvement, independent of the assigned teammate. Null when the agent has never participated.",
      example: "active",
    }),
  id: z.string().openapi({
    description: "Conversation ID.",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
  status: z.enum(statuses).openapi({
    description:
      "Conversation status. `open`: active and waiting on the team or the customer. `snoozed`: set aside until `snoozedUntil`, or until the customer replies when `snoozedUntil` is null. `closed`: ended; `endReason` says why when it was ended with a reason.",
    example: "open",
  }),
  priority: z.enum(priorities).openapi({
    description:
      "Triage priority set by a teammate. `none`: not set (the default). `low`, `medium`, `high`, `urgent`: lowest to highest.",
    example: "high",
  }),
  channel: z.string().openapi({
    description:
      "Channel the conversation is conducted on now: `messenger` (in-app chat from the widget, the portal or a ticket form), `email` or `github`. It can change, for example a widget thread answered by email becomes `email`. `source` keeps where it arrived.",
    example: "messenger",
  }),
  source: z.string().openapi({
    description:
      "Where the conversation arrived from. It never changes. Values in use include `widget`, `portal`, `email`, `github` and `ticket_form`.",
    example: "widget",
  }),
  subject: z.string().nullable().openapi({
    description:
      "Plain-text subject, usually the email subject or the start of the first message. Null when there's none.",
    example: "Can't sign in after resetting my password",
  }),
  lastMessagePreview: z.string().nullable().openapi({
    description:
      "Plain-text preview of the latest customer-visible message, at most 140 characters; longer text is usually cut with an ellipsis. Internal notes never appear here. Null when there's none.",
    example:
      "I tried the reset link twice, but it still says my session expired.",
  }),
  lastMessageAt: responseTimestamp.openapi({
    description:
      "Time of the latest customer-visible message, in ISO 8601 UTC. Internal notes and system notices don't change it. The `recent`, `oldest` and `priority` list sorts use it.",
    example: "2026-03-14T09:26:53.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the conversation was created, in ISO 8601 UTC.",
    example: "2026-03-14T08:02:11.000Z",
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the conversation last changed (a message, a state change or an edit), in ISO 8601 UTC. Null when nothing has changed since it was created.",
    example: "2026-03-14T09:26:53.000Z",
  }),
  visitorPrincipalId: z.string().openapi({
    description:
      "Principal ID of the visitor: the customer the conversation is with (its requester).",
    example: "principal_01m8rxv9wze05sk3mrfwrkfn67",
  }),
  visitorName: z.string().nullable().openapi({
    description:
      "Visitor's name: their account name, else their profile display name. Null when neither is set.",
    example: "Dana Whitfield",
  }),
  /** The visitor's profile picture, as posts show their author's. */
  visitorAvatarUrl: z.string().nullable().openapi({
    description:
      "URL of the visitor's profile picture. Null when there's none.",
    example: "https://example.com/avatars/dana.png",
  }),
  visitorEmail: z.string().nullable().openapi({
    description:
      "Best known email address of the visitor: the address stored on the conversation, else the visitor's contact email, else their account email. Placeholder addresses of anonymous visitors are never shown. Null when no real address is known.",
    example: "dana@example.com",
  }),
  isTest: z.boolean().openapi({
    description:
      "True when the visitor is a teammate's test customer. Lists and counts leave test conversations out.",
    example: false,
  }),
  assignedAgentPrincipalId: z.string().nullable().openapi({
    description:
      "Principal ID of the teammate assigned to the conversation. Null when no teammate is assigned. Independent of `assignedTeamId`.",
    example: "principal_01m8rxv9wze05sk3n53hn2z16n",
  }),
  productName: z
    .string()
    .nullable()
    .optional()
    .openapi({ description: "Current product name for the inbox." }),
  productId: z.string().nullable().optional().openapi({
    description:
      "Originating support product, or null for workspace-wide conversations.",
  }),
  assignedTeamId: z.string().nullable().openapi({
    description:
      "ID of the team the conversation is assigned to. Null when no team is assigned. Independent of `assignedAgentPrincipalId`.",
    example: "team_01m8rxv9wze05sk3nqtd18s18g",
  }),
  mailboxId: z.string().nullable().optional().openapi({
    description:
      "Connected mailbox ID associated with this conversation, or null when not backed by a native mailbox.",
  }),
  visibility: z.enum(["shared", "private"]).optional().openapi({
    description:
      "Conversation visibility: `shared` for workspace teammates or `private` for personal mailbox threads.",
  }),
  ownerPrincipalId: z.string().nullable().optional().openapi({
    description:
      "Owning teammate principal ID for private personal-mailbox conversations, or null for shared conversations.",
  }),
  aiExcluded: z.boolean().optional().openapi({
    description:
      "True when this conversation is excluded from AI search, indexing, and summaries.",
  }),
  isStarred: z.boolean().optional().openapi({
    description: "True when the conversation is starred in its mailbox.",
  }),
  mailboxFolderRole: z
    .enum(["inbox", "sent", "archive", "spam", "drafts"])
    .nullable()
    .optional()
    .openapi({
      description:
        "Current normalized mailbox folder role (`inbox`, `sent`, `archive`, `spam`, `drafts`), or null.",
    }),
  unreadCount: z.number().openapi({
    description:
      "Number of customer messages (not deleted) sent after the team's read mark `agentLastReadAt`, or all of them when the team has never read the conversation.",
    example: 2,
  }),
  waitingSince: nullableResponseTimestamp.openapi({
    description:
      "Time the customer started waiting for a teammate's reply, in ISO 8601 UTC. A customer message sets it when it isn't set yet, and so does the AI assistant handing the conversation to the team. A teammate reply clears it. Null when nobody is waiting.",
    example: "2026-03-14T09:20:40.000Z",
  }),
  snoozedUntil: nullableResponseTimestamp.openapi({
    description:
      "Wake time of a snoozed conversation, in ISO 8601 UTC. Null when it isn't snoozed or is snoozed until the customer replies.",
    example: "2026-03-16T08:00:00.000Z",
  }),
  resolvedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the conversation was closed, in ISO 8601 UTC. Null while it's open or snoozed; reopening clears it.",
    example: "2026-03-14T10:05:00.000Z",
  }),
  /** Set while archived: the conversation lists only in the archived view. */
  archivedAt: nullableResponseTimestamp.openapi({
    description:
      "Time a teammate archived the conversation, in ISO 8601 UTC. While set, the conversation lists only in `view=archived`, whatever its status. A new customer message clears it. Null when not archived.",
    example: null,
  }),
  endReason: z.string().nullable().openapi({
    description:
      "Why the conversation was ended: `resolved`, `tracked_as_feedback`, `duplicate`, `no_response`, `spam` or `other`, or `merged` when it was merged into another conversation. Null when it wasn't ended with a reason; reopening clears it.",
    example: "resolved",
  }),
  endNote: z.string().nullable().openapi({
    description:
      "Teammate's free-text note on why the conversation ended. Null when none was given; reopening clears it.",
    example: "Customer confirmed the new password works.",
  }),
  spamReason: z.string().nullable().openapi({
    description:
      "What filed the conversation as spam, such as `manual` (a teammate) or `heuristic` (the automatic content check on arrival). Null unless it was ended as spam; reopening or restoring clears it.",
    example: null,
  }),
  csatRating: z.number().nullable().openapi({
    description:
      "Customer satisfaction rating the visitor gave, from 1 (worst) to 5 (best). Null when not rated.",
    example: 5,
  }),
  forwardParseFailed: z.boolean().openapi({
    description:
      "True when a teammate-forwarded email couldn't be parsed cleanly (for example the original sender's address was stripped), so the requester should be checked. Setting the requester clears it.",
    example: false,
  }),
  agentLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "Team read mark, in ISO 8601 UTC: set when a teammate marks the conversation read or replies, moved back when one marks it unread. Shared by the whole team. Null when never read.",
    example: "2026-03-14T09:25:00.000Z",
  }),
  visitorLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "Time the visitor last read the conversation, in ISO 8601 UTC. Null when never read.",
    example: "2026-03-14T09:24:12.000Z",
  }),
  tags: z.array(tagRef).openapi({
    description:
      "Tags on the conversation, sorted by name. Archived tags are left out.",
  }),
});

export const attributeValue = z
  .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
  .nullable();
export const attributeEntry = z.object({
  key: z.string().openapi({
    description:
      "Attribute key, as defined in the conversation attribute settings.",
    example: "plan",
  }),
  value: attributeValue.openapi({
    description:
      "Stored value: a string, a number, a boolean, a list of strings (multi-select) or null.",
    example: "enterprise",
  }),
  source: z.string().nullable().openapi({
    description:
      "Who set the value, such as `teammate`. Null for a value stored without a source.",
    example: "teammate",
  }),
  at: z.string().nullable().openapi({
    description:
      "Time the value was set, as an ISO 8601 string. Null when no time was stored.",
    example: "2026-03-14T09:30:00.000Z",
  }),
});
export const conversationDetail = conversationItem.extend({
  attributes: z.array(attributeEntry).openapi({
    description:
      "Custom attribute values stored on the conversation. Values of an invalid shape are left out.",
  }),
  translation: z
    .object({
      enabled: z.boolean().openapi({
        description:
          "True when a teammate turned on inbox translation for this conversation.",
        example: false,
      }),
      detectedLanguage: z.string().nullable().openapi({
        description:
          "Language detected from the visitor's messages. Null when no language has been detected.",
        example: null,
      }),
      dismissedAt: nullableResponseTimestamp.openapi({
        description:
          "Time a teammate dismissed the translation suggestion, in ISO 8601 UTC. Null when never dismissed; turning translation on clears it.",
        example: null,
      }),
    })
    .openapi({ description: "Inbox translation state of the conversation." }),
  summary: z.string().nullable().openapi({
    description:
      "AI-generated summary of the conversation. Null until one has been generated.",
    example:
      "Dana can't sign in after a password reset. The team reset the password again and asked her to retry.",
  }),
  summaryUpdatedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the summary was last generated, in ISO 8601 UTC. Null when there's no summary.",
    example: "2026-03-14T09:40:00.000Z",
  }),
  csatComment: z.string().nullable().openapi({
    description:
      "Comment the visitor left with their satisfaction rating. Null when none.",
    example: "Quick and friendly, thanks!",
  }),
});
export const changedConversation = conversationDetail.extend({
  changed: z.boolean().openapi({
    description:
      "True when the request changed the conversation. False for a no-op, which records no event.",
    example: true,
  }),
});
