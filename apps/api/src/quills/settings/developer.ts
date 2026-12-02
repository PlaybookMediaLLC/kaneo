import { z } from "../../openapi";
import { bool, defined, parseJson, settingsArea } from "./area";

// Routes come from settingsArea, which declares them with ../framework/define-route.
// Quills developer switches. Kaneo API keys and the Kaneo MCP server keep their own settings.

const config = z.object({
  mcpEnabled: z.boolean().openapi({
    description:
      "The MCP server switch: lets MCP clients use the feedback and support data of this workspace. Default true.",
    example: true,
  }),
  mcpPortalAccessEnabled: z.boolean().openapi({
    description:
      "The portal MCP switch: lets signed-in portal users connect an MCP client. Default false.",
    example: false,
  }),
  oauthDynamicClientRegistrationEnabled: z.boolean().openapi({
    description:
      "The OAuth client registration switch: lets apps register themselves as OAuth clients. Default true.",
    example: true,
  }),
  personalApiKeysEnabled: z.boolean().openapi({
    description:
      "The personal API key switch: lets people create personal API keys for this workspace. Default true.",
    example: true,
  }),
});

/** Receipt fields: the four switches. Kaneo API keys and their secrets are not settings here. */
export const developerReceipt = [
  "developerConfig.mcpEnabled",
  "developerConfig.mcpPortalAccessEnabled",
  "developerConfig.oauthDynamicClientRegistrationEnabled",
  "developerConfig.personalApiKeysEnabled",
] as const;

export default settingsArea({
  name: "developer",
  title: "Developer",
  label: "developer",
  response: config,
  read: (row) => {
    const stored = parseJson(row.developerConfig);
    return {
      mcpEnabled: bool(stored.mcpEnabled, true),
      mcpPortalAccessEnabled: bool(stored.mcpPortalAccessEnabled, false),
      oauthDynamicClientRegistrationEnabled: bool(
        stored.oauthDynamicClientRegistrationEnabled,
        true,
      ),
      personalApiKeysEnabled: bool(stored.personalApiKeysEnabled, true),
    };
  },
  patch: config.partial(),
  receipt: developerReceipt,
  apply: (row, patch) => ({
    developerConfig: JSON.stringify({
      ...parseJson(row.developerConfig),
      ...defined(patch),
    }),
  }),
});
