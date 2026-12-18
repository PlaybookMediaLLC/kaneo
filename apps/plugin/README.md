# Albus Plugin & MCP Server

Connect AI coding assistants and agents — Claude Code, Cursor, Codex, ChatGPT, VS Code, Cline, Gemini CLI, and Windsurf — to your [Albus](https://usealbus.app) workspace over Streamable HTTP MCP.

## What you can do

- **Support inbox.** List conversations waiting on your team, read full timelines including internal notes, reply to customers, leave internal notes with teammate mentions, assign threads, set priorities, snooze, or resolve them.
- **Help center.** Browse categories, search and read articles, draft new Markdown articles for human review, and publish or unpublish articles.
- **Feedback boards & roadmap.** Search posts by board, status, tag, votes, customer revenue, or score; find similar posts; merge duplicates; record proxy votes; leave public or internal comments; and update roadmap statuses.
- **Changelog & verified releases.** Draft, create, schedule, and publish changelog entries linked to shipped requests, and inspect or verify release drafts.
- **Customers & companies.** Look up customers by ID, email, or external ID, inspect company plans and attributes, and list workspace teammates.
- **Projects & tasks.** Search and manage projects, tasks, custom fields, comments, labels, relations, and task-level customer demand context.

Read-only tools are annotated with `readOnlyHint: true`, while write tools leave it unset so your client can prompt before making changes.

## Install

Albus ships a built-in Streamable HTTP MCP endpoint on every instance:
- **Albus Cloud:** `https://app.usealbus.app/api/mcp`
- **Self-hosted:** `https://<your-albus-host>/api/mcp`

Replace `https://app.usealbus.app/api/mcp` with your own instance URL in any configuration below when running self-hosted.

### VS Code with GitHub Copilot

Add the server to `.vscode/mcp.json`:

```json
{
  "servers": {
    "albus": {
      "type": "http",
      "url": "https://app.usealbus.app/api/mcp"
    }
  }
}
```

### Claude Code

From a checkout of this repository, load the plugin directly (which adds both the remote MCP server and the bundled skills):

```bash
claude --plugin-dir ./apps/plugin
```

If `apps/plugin/` is published to the root of a dedicated marketplace repository, install it with:

```text
/plugin marketplace add <owner>/<plugin-repo>
/plugin install albus@albus
```

Then run `/mcp`, choose `albus`, and complete OAuth sign-in in your browser.

Bundled skills:
- `/albus:work-the-support-inbox` walks through conversations waiting on your team, checks the help center, and drafts customer replies for your confirmation.
- `/albus:set-up-albus` embeds the Albus widget in your app, wires server-signed HS256 identity tokens for signed-in users, and adds Feedback, What's new, Help, and Support links to your menus.

To add the MCP server without the skills:

```bash
claude mcp add --transport http --scope user albus https://app.usealbus.app/api/mcp
```

### Cursor

Add the server to `~/.cursor/mcp.json` (global) or `.cursor/mcp.json` (project) and sign in over OAuth:

```json
{
  "mcpServers": {
    "albus": {
      "url": "https://app.usealbus.app/api/mcp"
    }
  }
}
```

### Codex

```bash
codex mcp add albus --url https://app.usealbus.app/api/mcp
```

### Cline and other Streamable HTTP clients

See [llms-install.md](llms-install.md) for agent-ready installation steps, or point any Streamable HTTP MCP client at:

```text
https://app.usealbus.app/api/mcp
```

OAuth 2.1 + PKCE discovery metadata is served at:
- `/.well-known/oauth-protected-resource/api/mcp`
- `/.well-known/oauth-authorization-server/api`
- `https://usealbus.app/.well-known/mcp/server-card.json`

Clients that do not support OAuth can create a personal API key under `Settings -> API` in Albus and pass it as `Authorization: Bearer YOUR_API_KEY`.

## Permissions and revoking access

Every tool call executes with the authenticated user's own workspace membership, role permissions, team scope, and (when using an API key) API-key scopes. The MCP server never escalates privileges or crosses workspace boundaries.

You can manage MCP and OAuth settings or revoke personal API keys at any time under `Settings -> API` in your Albus workspace.

## What this plugin sends to Albus

The remote MCP server receives only the tool calls and arguments you or your assistant invoke. The `set-up-albus` skill makes no network requests of its own; it edits files in your target project.

## In this directory

- `.claude-plugin/`, `.mcp.json`, and `skills/`: the Claude Code plugin and skills (`work-the-support-inbox` and `set-up-albus`).
- `plugin.json` and `mcp.json`: the OpenAI / Agent Plugins package manifest.
- `server.json`: the [MCP Registry](https://registry.modelcontextprotocol.io) manifest (`io.github.playbookmediallc/albus`).
- `assets/`: approved Albus icon assets (`512x512` and `400x400`).
- `llms-install.md`: setup instructions for AI agents such as Cline.
- `scripts/validate-plugin.mjs`: automated validation suite verifying manifest schemas, paths, icon dimensions, URL alignment, and that every referenced tool is registered by the MCP server.

The Streamable HTTP MCP server itself lives in `apps/api/src/mcp/`, and the shared tool catalog lives in `packages/mcp/src/tools/`.

## Links

- Website: https://usealbus.app
- MCP documentation: https://docs.usealbus.app/core/integrations/mcp
- Widget documentation: https://docs.usealbus.app/quills/widget
- Support: https://usealbus.app/support
- Privacy policy: https://usealbus.app/privacy
- Terms of service: https://usealbus.app/terms

## License

MIT
