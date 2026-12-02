import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import {
  credentialText,
  sealCredentials,
  validateWebhookUrl,
} from "../framework/integration-config";
import {
  connect,
  connectErrors,
  connected,
  connectedEvent,
  ntfyTopic,
} from "./connect";

const saveNtfy = defineQuillsRoute({
  method: "put",
  path: "/integrations/ntfy/connection",
  operationId: "saveQuillsNtfy",
  summary: "Connect an ntfy topic",
  description:
    "The topic URL must resolve to a public address. The URL and the optional access token are stored encrypted and never returned. Nothing is sent when they are saved. Creates the connection, or replaces the credentials of an existing one (a new installation; event mappings stay). Records an `integration.connected` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    url: z.url().max(2048).openapi({
      description:
        "Topic URL, `https://{host}/{topic}`. The topic has letters, digits, `-` and `_`. Stored encrypted and never returned.",
      example: "https://ntfy.sh/acme-feedback",
    }),
    token: z.string().max(500).regex(credentialText).optional().openapi({
      description:
        "Access token for a protected topic. Omitted: the topic is public. Stored encrypted and never returned.",
    }),
  }),
  load: async ({ body }) => {
    ntfyTopic(body.url);
    const url = new URL(await validateWebhookUrl(body.url));
    const { token } = body;
    return {
      secrets: sealCredentials(
        token ? { url: url.href, token } : { url: url.href },
      ),
      workspaceName: "ntfy",
      account: url.hostname,
    };
  },
  response: connected,
  responseDescription: "The connection without its URL or token",
  errors: connectErrors,
  event: connectedEvent,
  handler: ({ db, actor, loaded }) => connect(db, actor, "ntfy", loaded),
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...saveNtfy,
);
