import { brand } from "@kaneo/branding";

export const dynamic = "force-static";

const SITE = brand.publicUrl.replace(/\/$/, "");
const APP = brand.clientUrl.replace(/\/$/, "");
const NAME = brand.name;

export function GET() {
  const mcpUrl = `${APP}/api/mcp`;
  const card = {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: brand.mcpRegistryName,
    title: `${NAME} MCP Server`,
    version: "1.0.0",
    description: `Connect AI coding agents and assistants to ${NAME} support inbox, help center, feedback boards, customer context, support signals, roadmaps, changelogs, and verified releases.`,
    websiteUrl: `${SITE}/api-platform`,
    remotes: [{ type: "streamable-http", url: mcpUrl }],
    serverUrl: mcpUrl,
    serverInfo: {
      name: `${NAME} MCP Server`,
      version: "1.0.0",
    },
    url: mcpUrl,
    transport: { type: "streamable-http" },
    capabilities: { tools: true },
    authentication: {
      type: "oauth2",
      scopes: [
        "Read and reply to customer support conversations",
        "Search, draft, and publish help center articles",
        "Read feedback boards, posts, statuses, and tags",
        "Inspect customer context, companies, and feedback signals",
        "Create, merge, and update posts, proxy votes, and comments",
        "Draft and publish changelogs and verify releases",
      ],
    },
    tools: [
      {
        name: "quills_list_conversations",
        description:
          "List support conversations and threads waiting on the team.",
      },
      {
        name: "quills_get_conversation",
        description:
          "Get one support conversation with tags, attributes, and summary.",
      },
      {
        name: "quills_list_conversation_messages",
        description:
          "Read a support conversation's messages and internal notes.",
      },
      {
        name: "quills_reply_conversation",
        description:
          "Send a public reply to the customer in a support conversation.",
      },
      {
        name: "quills_add_conversation_note",
        description:
          "Add an internal team-only note to a support conversation.",
      },
      {
        name: "quills_assign_conversation",
        description: "Assign or unassign a support conversation.",
      },
      {
        name: "quills_set_conversation_status",
        description: "Open, snooze, or close a support conversation.",
      },
      {
        name: "quills_end_conversation",
        description: "Close a support conversation with a resolution reason.",
      },
      {
        name: "quills_set_conversation_priority",
        description: "Set the triage priority of a support conversation.",
      },
      {
        name: "quills_list_help_categories",
        description: "List help center categories and article counts.",
      },
      {
        name: "quills_list_help_articles",
        description: "Search and list help center articles.",
      },
      {
        name: "quills_get_help_article",
        description: "Read a help center article's full Markdown body.",
      },
      {
        name: "quills_create_help_article",
        description: "Draft a new help center article in Markdown.",
      },
      {
        name: "quills_update_help_article",
        description:
          "Update, move, publish, or unpublish a help center article.",
      },
      {
        name: "quills_list_boards",
        description: "List feedback boards in the workspace.",
      },
      {
        name: "quills_list_statuses",
        description: "List feedback and roadmap statuses.",
      },
      {
        name: "quills_list_tags",
        description: "List workspace feedback tags.",
      },
      {
        name: "quills_list_posts",
        description: "List and filter customer feedback posts.",
      },
      {
        name: "quills_get_post",
        description: "Retrieve a feedback post with votes and comments.",
      },
      {
        name: "quills_list_feedback_signals",
        description:
          "List feature requests and signals extracted from support conversations.",
      },
      {
        name: "get_task_customer_context",
        description:
          "Retrieve linked customers, votes, and support context for a project task.",
      },
      {
        name: "quills_find_similar_feedback",
        description:
          "Search for potential duplicate or related feedback posts.",
      },
      {
        name: "quills_create_post",
        description: "Create a new customer feedback post.",
      },
      {
        name: "quills_add_proxy_vote",
        description: "Record a customer vote on behalf of an end user.",
      },
      {
        name: "quills_add_comment",
        description: "Post a comment on a feedback item.",
      },
      {
        name: "quills_set_post_status",
        description: "Transition a feedback post across roadmap statuses.",
      },
      {
        name: "quills_update_post_tags",
        description: "Assign or remove tags on a feedback post.",
      },
      {
        name: "quills_merge_post",
        description: "Merge a duplicate feedback post into a canonical post.",
      },
      {
        name: "quills_get_context",
        description: "Read the workspace context and caller principal ID.",
      },
      {
        name: "quills_list_teammates",
        description:
          "List current workspace teammates and their principal IDs.",
      },
      {
        name: "quills_list_users",
        description: "List or search customers and leads.",
      },
      {
        name: "quills_get_user",
        description: "Get one customer or lead with segments and tags.",
      },
      {
        name: "quills_find_users_by_email",
        description: "Find a customer or matching leads by email address.",
      },
      {
        name: "quills_find_user_by_external_id",
        description: "Look up a customer contact by external user ID.",
      },
      {
        name: "quills_list_companies",
        description: "List or search customer companies.",
      },
      {
        name: "quills_get_company",
        description: "Get one customer company with plan and attributes.",
      },
      {
        name: "quills_draft_changelog",
        description: "Generate a changelog draft from shipped feedback posts.",
      },
      {
        name: "quills_list_changelog",
        description: "List published and draft changelog entries.",
      },
      {
        name: "quills_get_changelog",
        description: "Retrieve a single changelog entry with its linked posts.",
      },
      {
        name: "quills_list_changelog_categories",
        description: "List changelog categories configured in the workspace.",
      },
      {
        name: "quills_create_changelog",
        description: "Create a new changelog entry.",
      },
      {
        name: "quills_update_changelog",
        description: "Update an existing changelog entry.",
      },
      {
        name: "quills_list_releases",
        description: "List release drafts and verified releases.",
      },
      {
        name: "quills_verify_release",
        description:
          "Verify a release and trigger linked requester notifications.",
      },
    ],
    documentation: `${SITE}/docs`,
  };

  return new Response(`${JSON.stringify(card, null, 2)}\n`, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
