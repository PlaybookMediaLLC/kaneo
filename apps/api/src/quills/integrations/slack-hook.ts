import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { kvStore } from "../../database/quills/schema/kv";
import { defineQuillsRoute } from "../framework/define-route";
import { slackHook } from "../framework/signed";

// POST /quills-public/signed/integrations/slack/{integrationId}/hooks/events: the Slack Events API
// for the assistant. framework/signed.ts checks the signature with the signing secret of the
// workspace's Slack app; the workspace is the integration's. While the assistant is on, a mention
// of the app or a direct message to it, from a person in the connected Slack team, is kept in
// kv_store for one day and recorded as integration.hook_received. The quills.ai worker answers it
// (assistant/engine/slack.ts). The message text never enters the event or the audit row.

const HOOK_TTL_MS = 86_400_000;
/** The kv_store key of a stored question. Slack event IDs are letters and digits. */
export const slackHookKey = (eventId: string) => `slack-hook:${eventId}`;
const slackId = z.string().max(100);

const receive = defineQuillsRoute({
  audience: "signed",
  verifier: slackHook,
  method: "post",
  path: "/integrations/{type}/{integrationId}/hooks/{kind}",
  operationId: "receiveQuillsAppHook",
  summary: "Receive a Slack app event for the assistant",
  description:
    "Called by the Slack Events API, not by API clients. The path names the Slack integration; the signing secret saved with the workspace's Slack app credentials checks the request: Slack signs the body (x-slack-signature, x-slack-request-timestamp; five minutes). Answers the URL verification challenge. While the workspace's Slack assistant is on, a mention of the app or a direct message to it, from a person in the connected Slack team, is kept for one day for the assistant to answer, and an `integration.hook_received` event is recorded; the message text never enters the event. Other events are ignored. A repeated event (the same `event_id`) changes nothing.",
  action: "create",
  params: z.object({
    type: z.enum(["slack"]).openapi({
      description: "Provider that sends the event. Always `slack`.",
      example: "slack",
    }),
    integrationId: z
      .string()
      .regex(/^integration_[0-9a-z]{26}$/)
      .openapi({
        description: "ID of the Slack integration.",
        example: "integration_01m8rxs5z7e8mtfnhk1f9zhgnz",
      }),
    kind: z.enum(["events"]).openapi({
      description: "Hook kind. Always `events` (the Slack Events API).",
      example: "events",
    }),
  }),
  body: z.object({
    type: z.string().max(64).openapi({
      description:
        "Slack payload type: `url_verification` for the challenge, `event_callback` for an event. Others are ignored.",
      example: "event_callback",
    }),
    challenge: z.string().max(500).optional().openapi({
      description: "Challenge of a `url_verification` payload, echoed back.",
    }),
    team_id: slackId.optional().openapi({
      description:
        "Slack team of the event. Must be the connected team, or the event is ignored.",
      example: "T0123ABCD",
    }),
    event_id: z
      .string()
      .regex(/^[A-Za-z0-9]{1,100}$/)
      .optional()
      .openapi({
        description:
          "Slack event ID. Identifies a delivery, so a Slack retry is a replay.",
        example: "Ev08ABCDEF12",
      }),
    event: z
      .object({
        type: z.string().max(64).openapi({
          description:
            "Slack event type. Only `app_mention`, and `message` in a direct message (`channel_type` `im`), are answered.",
          example: "app_mention",
        }),
        // Other event types carry objects here; they are ignored, not refused.
        user: slackId.optional().catch(undefined).openapi({
          description: "Slack user who sent the message.",
          example: "U0123ABCD",
        }),
        text: z.string().max(40_000).optional().openapi({
          description: "Message text. Kept for the assistant for one day.",
        }),
        channel: slackId.optional().catch(undefined).openapi({
          description: "Slack channel of the message.",
          example: "C08ABCD1234",
        }),
        channel_type: z.string().max(32).optional().openapi({
          description: "Slack channel type, such as `im` for a direct message.",
          example: "channel",
        }),
        ts: slackId.optional().openapi({
          description: "Slack timestamp of the message.",
          example: "1764511500.000100",
        }),
        thread_ts: slackId.optional().openapi({
          description:
            "Slack timestamp of the thread's parent message, when in a thread.",
          example: "1764511400.000200",
        }),
        bot_id: slackId.optional().openapi({
          description:
            "Set when a bot sent the message; such events are ignored.",
        }),
        subtype: z.string().max(64).optional().openapi({
          description:
            "Message subtype; events with one (edits, joins) are ignored.",
        }),
      })
      .optional()
      .openapi({
        description: "The Slack event of an `event_callback` payload.",
      }),
  }),
  response: z.object({
    challenge: z.string().nullable().openapi({
      description:
        "The challenge of a `url_verification` payload. Null for other payloads.",
    }),
    accepted: z.boolean().openapi({
      description:
        "True when the assistant will answer the event; false when it was ignored or repeated.",
    }),
  }),
  responseDescription:
    "The URL verification challenge, or whether the assistant will answer the event",
  replay: { challenge: null, accepted: false },
  event: ({ params, body }, result) =>
    result.accepted && {
      type: "integration.hook_received",
      entityType: "integration",
      entityId: params.integrationId,
      payload: { provider: "slack", hook: slackHookKey(body.event_id!) },
    },
  handler: async ({ db, body, credential }) => {
    const ignored = { challenge: null, accepted: false };
    if (body.type === "url_verification")
      return { challenge: body.challenge ?? "", accepted: false };
    const event = body.event;
    const config = credential.config;
    // The installation's own team only: a valid signature does not make another team's event ours.
    if (
      body.type !== "event_callback" ||
      !body.event_id ||
      !event ||
      !body.team_id ||
      body.team_id !== config.teamId ||
      event.bot_id ||
      event.subtype ||
      !event.user ||
      event.user === config.botUserId ||
      !event.channel ||
      !event.ts ||
      !event.text?.trim() ||
      !(
        event.type === "app_mention" ||
        (event.type === "message" && event.channel_type === "im")
      )
    )
      return ignored;
    const [row] = await db
      .select({ config: settings.assistantConfig })
      .from(settings)
      .limit(1);
    if (row?.config?.agents?.workspace?.slack?.enabled !== true) return ignored;
    await db
      .insert(kvStore)
      .values({
        workspaceKey: "_",
        key: slackHookKey(body.event_id),
        value: {
          team: body.team_id,
          channel: event.channel,
          user: event.user,
          ts: event.ts,
          threadTs: event.thread_ts ?? null,
          // A direct message: only the asker reads the answer.
          im: event.type === "message",
          text: event.text.slice(0, 4000),
        },
        expiresAt: new Date(Date.now() + HOOK_TTL_MS),
      })
      .onConflictDoNothing();
    return { challenge: null, accepted: true };
  },
});

export default apiRouter().openapi(...receive);
