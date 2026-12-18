import { brand, brandText } from "@kaneo/branding";

export const dynamic = "force-static";

const SITE = brand.publicUrl.replace(/\/$/, "");
const APP = brand.clientUrl.replace(/\/$/, "");
const NAME = brand.name;
const ARTICLE = /^[aeiou]/i.test(NAME) ? "an" : "a";
const WIDGET_PKG = brandText("@quills/widget");

export function GET() {
  const body = `# ${NAME} auth.md

> How AI agents, integrations, and customer widgets authenticate against ${ARTICLE} ${NAME} workspace. This public marketing site (${SITE}) requires no authentication.

## Audience

AI coding agents, automation clients, external apps, and frontend applications
acting on behalf of ${ARTICLE} ${NAME} workspace or verified end user.

## Provisioning credentials

Agents do not self-register. A workspace administrator provisions access via:

- **Workspace API keys:** created inside workspace settings with optional expiry.
  Send via \`Authorization: Bearer <api-key>\` or \`x-api-key\`.
- **Confined External App keys:** workspace admins register external apps with
  scoped permissions (\`APP_KEY_CONFINED\`) restricted to \`/apps/*\` routes.
- **MCP OAuth 2.0:** MCP clients connect to the streamable-HTTP MCP endpoint and
  complete OAuth 2.0 authorization as a workspace member.
- **Widget Verified Identity (HS256 JWT):** your backend signs short-lived JWTs
  with the workspace widget signing secret so returning customers merge cleanly
  and cannot impersonate other accounts.

## Supported authentication methods

| Method | Credential | Header / Surface |
| --- | --- | --- |
| Workspace API key | Bearer token | \`Authorization: Bearer <token>\` on \`${APP}/api\` |
| External App key | Confined Bearer token | \`Authorization: Bearer <token>\` on \`/api/quills/{workspaceId}/apps/*\` |
| OAuth 2.0 (MCP) | Access token | Streamable HTTP MCP endpoint (\`${APP}/api/mcp\`) |
| Widget Verified Identity | HS256 JWT | Passed via \`QuillsWidget\` \`identity={{ ssoToken }}\` or \`getIdentityToken\` (\`${WIDGET_PKG}\`) |

## Signing widget identity tokens (HS256 JWT)

Sign short-lived HS256 JWTs strictly on your server using \`${WIDGET_PKG}/next/server\` (\`createQuillsTokenRoute\` or \`signQuillsIdentityToken\`; also exported from \`${WIDGET_PKG}/server\` for non-Next.js runtimes):

\`\`\`ts
// app/api/support/token/route.ts
import { createQuillsTokenRoute } from "${WIDGET_PKG}/next/server";

export const GET = createQuillsTokenRoute({
  secret: process.env.QUILLS_WIDGET_SECRET,
  getUser: async (request) => {
    const session = await getSession(request);
    if (!session?.user?.email) return null;
    return {
      sub: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };
  },
});
\`\`\`

Or sign directly with \`signQuillsIdentityToken(claims, secret)\` and pass the token to \`QuillsWidget\` via \`identity={{ ssoToken }}\` or \`getIdentityToken\`:

\`\`\`tsx
import { QuillsWidget } from "${WIDGET_PKG}/react";

export function AppSupportAgent({
  ssoToken,
  userId,
}: {
  ssoToken?: string;
  userId?: string;
}) {
  return (
    <QuillsWidget
      instanceUrl="${APP}"
      workspace="<workspace>"
      identity={ssoToken ? { ssoToken } : undefined}
      identityKey={userId}
      getIdentityToken={() =>
        fetch("/api/support/token").then((res) =>
          res.ok && res.status !== 204 ? res.json().then((d) => d.token) : null,
        )
      }
    />
  );
}
\`\`\`

## Security rules

- Never pass tokens or API keys in query strings.
- Never paste secrets into chat transcripts; use environment variables or OS
  keychains.
- Every workspace query is enforced by PostgreSQL Row-Level Security (RLS) and
  workspace permission checks on the API.
- Enterprise workspaces support OAuth/OIDC SSO with back-channel logout.

## Discovery

- Onboarding playbook: ${SITE}/getting-started.md
- API catalog: ${SITE}/.well-known/api-catalog
- MCP server card: ${SITE}/.well-known/mcp/server-card.json
- OpenAPI specification: ${SITE}/openapi.json
- Interactive API reference: ${SITE}/api-reference
- LLM index: ${SITE}/llms.txt
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
