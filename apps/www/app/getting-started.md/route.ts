import { brand, brandText } from "@kaneo/branding";

export const dynamic = "force-static";

const SITE = brand.publicUrl.replace(/\/$/, "");
const APP = brand.clientUrl.replace(/\/$/, "");
const NAME = brand.name;
const ARTICLE = /^[aeiou]/i.test(NAME) ? "an" : "a";
const CLI = NAME.toLowerCase();
const ENV_PREFIX = NAME.toUpperCase();
const MCP_NAME = brand.mcpRegistryName;
const WIDGET_PKG = brandText("@quills/widget");

export function GET() {
  const body = `---
name: ${NAME}-getting-started
area: Getting Started
supported_surfaces: [cli, mcp, api, widget]
title: Onboard your AI coding agent to ${NAME}
description: >-
  Step-by-step playbook for AI coding agents (Claude Code, Codex, Cursor) to
  connect ${ARTICLE} ${NAME} workspace via the shipped CLI, MCP server, and OpenAPI REST
  API, embed the ${WIDGET_PKG} SDK, and configure grounded AI support.
url: ${SITE}/getting-started.md
---

# Set up ${NAME} from your AI coding agent

${NAME} combines a shared support inbox, grounded AI customer agent, live QA
scorecards, staged releases, conversational Operator, omnichannel support
(web chat, 4 native mobile SDKs, email, voice AI, WhatsApp, Instagram DM,
Messenger, Discord, SMS, Slack, and GitHub Issues), help center, status page,
feedback boards, public roadmap, changelog, and project boards.
This playbook gets an AI coding agent connected to a workspace safely without
pasting secrets into chat.

## 1. Prerequisites & authentication

Ask the user to create or open their workspace at ${APP} and generate a scoped
workspace API key (or authorize via OAuth 2.0 for MCP). Never ask the user to
paste secrets into chat; have them authenticate via the CLI or export credentials
in their own shell:

\`\`\`bash
# Option A: Authenticate the CLI in your terminal (supports --token, --api-url, --workspace)
${CLI} auth login --token "<workspace-api-key>" --api-url "${APP}" --workspace "<workspace-id>"
${CLI} auth doctor --json

# Option B: Export environment variables for headless CLI or REST calls
export ${ENV_PREFIX}_API_URL="${APP}"
export ${ENV_PREFIX}_WORKSPACE="<workspace-id>"
export ${ENV_PREFIX}_API_KEY="<workspace-api-key>"
\`\`\`

See ${SITE}/auth.md for full credential, OAuth 2.0, MCP, and HS256 widget JWT
details.

## 2. Operate with the shipped ${NAME} CLI

Use the CLI for deterministic, JSON/NDJSON-scriptable setup, doc sync, widget
snippets, AI policy inspection, eval runs, and conversation queries:

\`\`\`bash
# Verify auth, API reachability, and active workspace
${CLI} auth doctor --json

# Preview workspace setup, doc import, and widget config (zero writes)
${CLI} setup --workspace <name> --articles-from ./docs --plan

# Apply setup or import docs directly into Help Center / Knowledge
${CLI} docs import ./docs --publish
${CLI} docs import ./docs --target knowledge

# Generate ready-to-paste widget embed snippets
${CLI} widget snippet --format script
${CLI} widget snippet --format react
${CLI} widget snippet --format npm

# Manage AI skills, guidance rules, guardrail evals, and MCP connectors
${CLI} ai skills list
${CLI} ai skills get <skill-id>
${CLI} ai skills upload ./skills/refunds.md
${CLI} ai guidance list
${CLI} ai evals list
${CLI} ai evals run --channel widget
${CLI} ai connectors list

# Search conversations & inspect transcripts as JSON / NDJSON
${CLI} conversations search --ndjson
${CLI} conversations get <conversation-id> --messages --transcript --json

# Call any authenticated OpenAPI endpoint directly
${CLI} api /quills/{workspaceId}/assistant/eval-runs
\`\`\`

## 3. Connect the MCP server

Add the ${NAME} MCP server (\`${MCP_NAME}\`) to your coding agent configuration
using the server card at \`${SITE}/.well-known/mcp/server-card.json\`.

- **Registry name:** \`${MCP_NAME}\`
- **Transport:** Streamable HTTP (OAuth 2.0 at \`${APP}/api/mcp\`) or local stdio
- **Included Quills tools (22):** \`quills_list_boards\`, \`quills_list_statuses\`,
  \`quills_list_tags\`, \`quills_list_posts\`, \`quills_get_post\`,
  \`quills_list_feedback_signals\`, \`get_task_customer_context\`,
  \`quills_find_similar_feedback\`, \`quills_create_post\`, \`quills_add_proxy_vote\`,
  \`quills_add_comment\`, \`quills_set_post_status\`, \`quills_update_post_tags\`,
  \`quills_find_user_by_external_id\`, \`quills_draft_changelog\`,
  \`quills_list_changelog\`, \`quills_get_changelog\`,
  \`quills_list_changelog_categories\`, \`quills_create_changelog\`,
  \`quills_update_changelog\`, \`quills_list_releases\`, and \`quills_verify_release\`.

## 4. Embed the messenger widget in your app

Generate snippets via \`${CLI} widget snippet --format script|react|npm\` or
install the widget package directly in the user's frontend repository:

\`\`\`bash
npm install ${WIDGET_PKG}
\`\`\`

### React

\`\`\`tsx
import { QuillsWidget } from "${WIDGET_PKG}/react";

export function AppSupportWidget({ ssoToken }: { ssoToken?: string }) {
  return (
    <QuillsWidget
      instanceUrl={process.env.NEXT_PUBLIC_QUILLS_URL!}
      workspace={process.env.NEXT_PUBLIC_QUILLS_WORKSPACE!}
      identity={ssoToken ? { ssoToken } : undefined}
    />
  );
}
\`\`\`

### Next.js (App Router)

\`\`\`ts
// app/api/support/token/route.ts
import { createQuillsTokenRoute } from "${WIDGET_PKG}/next/server";

export const GET = createQuillsTokenRoute({
  secret: process.env.QUILLS_WIDGET_SECRET,
  getUser: async (request) => {
    const session = await getSession(request);
    if (!session?.user?.email) return null;
    return { sub: session.user.id, email: session.user.email, name: session.user.name };
  },
});
\`\`\`

\`\`\`tsx
// components/support-agent.tsx
"use client";
import { usePathname } from "next/navigation";
import { QuillsNextSupport } from "${WIDGET_PKG}/next";

export function SupportAgent({ userId }: { userId?: string | null }) {
  const pathname = usePathname();
  return (
    <QuillsNextSupport
      instanceUrl={process.env.NEXT_PUBLIC_QUILLS_URL!}
      workspace={process.env.NEXT_PUBLIC_QUILLS_WORKSPACE!}
      pathname={pathname}
      userKey={userId}
    />
  );
}
\`\`\`

### Plain HTML / Script Tag

\`\`\`html
<script
  defer
  src="${APP}/api/quills-public/<workspace>/widget/sdk.js"
  data-instance-url="${APP}"
  data-workspace="<workspace>"
></script>
\`\`\`

Framework adapters are included in \`${WIDGET_PKG}\` for vanilla JS, React,
Next.js, Vue (\`QuillsVuePlugin\`), Svelte (\`quillsSupport\`), Solid
(\`mountQuillsSupport\`), Web Components (\`<quills-support>\`), Tauri, and
Electron, plus native mobile SDKs: \`quills-swift\` (iOS/macOS),
\`quills-kit\` / \`quills-widget\` (Android Kotlin), \`quills_support\` (Flutter),
and \`@quills/react-native\`.

## 5. Configure grounded AI support over CLI or REST

Use the CLI (\`${CLI} ai ...\`, \`${CLI} api /quills/{workspaceId}/...\`) or
the OpenAPI specification at \`${SITE}/openapi.json\` (interactive docs at
\`${SITE}/api-reference\`):

1. **Import Help Center articles & snippets** — run
   \`${CLI} docs import ./docs --publish\` (or \`--target knowledge\`) or call
   \`POST /api/quills/{workspaceId}/help-center/articles\`.
2. **Add Skills (Procedures) & Guidance rules** — manage via
   \`${CLI} ai skills list|get|upload\` and \`${CLI} ai guidance list\` (or the
   Teammate Admin UI / REST API).
3. **Configure Decline Topics** — call
   \`POST /api/quills/{workspaceId}/assistant/decline-topics\` to mark sensitive
   areas (refunds, contracts, pricing) as \`quote_only\` or \`always_handoff\`.
4. **Run the Guardrail Eval Gate** — run \`${CLI} ai evals run --channel widget\`
   or call \`POST /api/quills/{workspaceId}/assistant/eval-runs\` with body
   \`{"channel": "widget"}\` to execute the 6 deterministic grounding, citation,
   decline-topic, and escalation checks before enabling \`auto\` mode:

\`\`\`bash
${CLI} ai evals run --channel widget
\`\`\`

5. **Start in Draft Mode & Promote via Staged Releases** — enable \`draft\` mode
   first, review Live QA Scorecards, and promote changes safely through
   \`draft -> canary (10% / 50%) -> live (100%)\` with instant rollback.

## 6. Official discovery links

- Canonical facts: ${SITE}/ai-instructions
- Authentication guide: ${SITE}/auth.md
- CLI & agent onboarding: ${SITE}/cli
- MCP server card: ${SITE}/.well-known/mcp/server-card.json
- API catalog: ${SITE}/.well-known/api-catalog
- OpenAPI spec: ${SITE}/openapi.json
- Interactive API reference: ${SITE}/api-reference
- LLM site index: ${SITE}/llms.txt
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
