# Fin auth.md

> How AI agents get credentials to act on an Intercom workspace (the workspace Fin runs in). This site, fin.ai, is a public marketing site: it needs no authentication and offers no agent registration of its own.

## Audience

AI agents and agent platforms acting on behalf of an Intercom customer — reading conversations, contacts and companies, or managing Help Center content.

## Registration and provisioning

Agents do not self-register. A workspace admin provisions access in one of these ways:

- **Private app (single workspace):** create an app in the Intercom Developer Hub (https://app.intercom.com/a/apps/_/developer-hub). The app's Authentication page issues an access token for that workspace.
- **Public app (many workspaces):** register an app in the Developer Hub and use OAuth 2.0. Users authorize at https://app.intercom.com/oauth and the app exchanges the code at https://api.intercom.io/auth/eagle/token. Guide: https://developers.intercom.com/docs/build-an-integration/learn-more/authentication
- **MCP clients:** connect to the Intercom MCP server at https://mcp.intercom.com/mcp and complete its OAuth 2.0 sign-in as a workspace user. Guide: https://developers.intercom.com/docs/guides/mcp

## Supported methods

| Method | Credential | Endpoint |
| --- | --- | --- |
| Access token (private app) | Bearer token | https://api.intercom.io |
| OAuth 2.0 authorization code (public app) | Bearer token | https://api.intercom.io |
| OAuth 2.0 (MCP) | Bearer token issued by the MCP sign-in | https://mcp.intercom.com/mcp |

## Using credentials

- Send the token in the `Authorization: Bearer <token>` header. Do not put it in a query string.
- Pin the REST API version with the `Intercom-Version` header.
- Workspaces hosted in the EU or Australia use https://api.eu.intercom.io or https://api.au.intercom.io.
- Tokens carry the permissions the admin granted the app; requests outside them fail with 401 or 403.

## Discovery

- API catalog: https://fin.ai/.well-known/api-catalog
- MCP server card: https://fin.ai/.well-known/mcp/server-card.json
- REST API reference: https://developers.intercom.com/docs
- llms.txt: https://fin.ai/llms.txt
