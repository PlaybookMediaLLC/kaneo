# Installing the Albus MCP server (instructions for AI agents)

Albus exposes a built-in Streamable HTTP MCP endpoint at `/api/mcp`:
- **Albus Cloud:** `https://app.usealbus.app/api/mcp`
- **Self-hosted Albus:** `https://<your-albus-host>/api/mcp`

This plugin directory holds configuration and agent skills only — do not clone it as a server, build a separate daemon, or start a local process to use the hosted endpoint.

1. Add a remote MCP server with these settings:
   - Name: `albus`
   - URL: `https://app.usealbus.app/api/mcp` (or the user's self-hosted `/api/mcp` URL if they provide one)
   - Transport: Streamable HTTP

   In Cline, add this entry to the `mcpServers` object in `cline_mcp_settings.json` and preserve every existing server:

   ```json
   {
     "mcpServers": {
       "albus": {
         "type": "streamableHttp",
         "url": "https://app.usealbus.app/api/mcp",
         "disabled": false,
         "autoApprove": []
       }
     }
   }
   ```

   Write `streamableHttp` exactly as shown. Without `type`, Cline falls back to legacy SSE and the connection fails.

2. Do not ask the user for an API key unless their client does not support OAuth, and never write an API key into a tracked file. The server authenticates with OAuth 2.1 + PKCE and Dynamic Client Registration (`/.well-known/oauth-protected-resource/api/mcp`). When the `albus` row in Cline's MCP Servers panel shows an **Authenticate** button, ask the user to click it. A browser window opens where they sign in to Albus and approve the consent request. In the Cline CLI, run `cline mcp` and choose **Authorize OAuth**.

3. Verify the installation by calling `whoami` and `list_workspaces` (and optionally `quills_get_context` with a workspace ID). All three are read-only and confirm the authenticated account and accessible workspaces.

Notes:

- Every tool runs with the authenticated user's own workspace memberships and permissions.
- Leave `autoApprove` empty, or list only read-only tools (tools annotated with `readOnlyHint: true`, such as `whoami`, `list_workspaces`, `quills_get_context`, `quills_list_*`, `quills_get_*`, `quills_find_*`, `list_*`, `get_*`, `search`).
- Keep write tools behind approval — especially customer-facing writes such as `quills_reply_conversation` (sends a customer reply/email), `quills_add_comment` (when `isPrivate` is `false`), `quills_set_post_status` (notifies followers/voters), `quills_create_changelog` / `quills_update_changelog` (when `status: "published"` and `notify: true`), and `quills_update_help_article` (when `published: true`).
- If the **Authenticate** button reappears later, the 30-day token expired or was revoked. Re-authenticate in the browser.
- If the client cannot sign in with OAuth, the user can create a personal API key in Albus under `Settings -> API` and pass it as an `Authorization: Bearer YOUR_API_KEY` header via client secret storage (never commit tokens to source control).
- Claude Code users can install this plugin directly to get both the MCP server and the bundled skills (`work-the-support-inbox` and `set-up-albus`). See [README.md](README.md) for commands.
