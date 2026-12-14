import type {
  CachedConnectorTool,
  ConnectorAssignments,
  ConnectorToolPolicies,
} from "../../../database/quills/schema/connectors";

// Synthetic remote MCP connector fixtures for the demo workspace.

export interface ShowcaseConnectorSeed {
  name: string;
  slug: string;
  url: string;
  assignments: ConnectorAssignments;
  toolPolicies: ConnectorToolPolicies;
  tools: CachedConnectorTool[];
}

const TOOL_SEEN_AT = "2026-12-01T10:00:00.000Z";

export const SHOWCASE_CONNECTORS: readonly ShowcaseConnectorSeed[] = [
  {
    name: "Stripe Billing MCP",
    slug: "stripe-billing",
    url: "https://mcp.stripe.example.test/v1/mcp",
    assignments: { agent: true, copilot: true, workspace: true },
    toolPolicies: {
      groupDefaults: { read: "always", write: "approval" },
      tools: { issue_refund: "approval" },
    },
    tools: [
      {
        name: "lookup_subscription",
        title: "Lookup Subscription",
        description:
          "Fetch active subscription plan, seat count, and renewal date by customer email.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: { customerEmail: { type: "string", format: "email" } },
          required: ["customerEmail"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "list_invoices",
        title: "List Invoices",
        description:
          "Return the 10 most recent paid or open invoices for a Stripe customer.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: {
            customerId: { type: "string" },
            limit: { type: "integer" },
          },
          required: ["customerId"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "preview_proration",
        title: "Preview Proration",
        description:
          "Calculate prorated credit or charge for a proposed seat or plan tier change.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: {
            subscriptionId: { type: "string" },
            newSeats: { type: "integer" },
          },
          required: ["subscriptionId", "newSeats"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "issue_refund",
        title: "Issue Refund",
        description:
          "Create a full or partial Stripe refund against a settled invoice charge.",
        annotations: { readOnlyHint: false, destructiveHint: true },
        inputSchema: {
          type: "object",
          properties: {
            invoiceId: { type: "string" },
            amountCents: { type: "integer" },
            reason: { type: "string" },
          },
          required: ["invoiceId", "amountCents", "reason"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
    ],
  },
  {
    name: "Linear Engineering MCP",
    slug: "linear-engineering",
    url: "https://mcp.linear.example.test/v1/mcp",
    assignments: { agent: false, copilot: true, workspace: true },
    toolPolicies: {
      groupDefaults: { read: "always", write: "approval" },
      tools: { create_bug_issue: "approval" },
    },
    tools: [
      {
        name: "search_issues",
        title: "Search Engineering Issues",
        description:
          "Search Linear engineering issues by keyword, label, or error code.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string" },
            teamKey: { type: "string" },
          },
          required: ["query"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "get_issue_status",
        title: "Get Issue Status",
        description:
          "Retrieve current cycle, assignee, and release milestone for a Linear issue.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: { issueKey: { type: "string" } },
          required: ["issueKey"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "create_bug_issue",
        title: "Create Bug Issue",
        description:
          "File a triaged engineering bug linked back to the customer conversation.",
        annotations: { readOnlyHint: false, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            priority: { type: "integer" },
          },
          required: ["title", "description"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
    ],
  },
  {
    name: "Order Fulfillment MCP",
    slug: "order-fulfillment",
    url: "https://mcp.fulfillment.example.test/v1/mcp",
    assignments: { agent: true, copilot: true, workspace: false },
    toolPolicies: {
      groupDefaults: { read: "always", write: "approval" },
      tools: { request_reshipment: "approval" },
    },
    tools: [
      {
        name: "get_shipment_status",
        title: "Get Shipment Status",
        description:
          "Look up real-time carrier tracking milestones and estimated delivery window.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: { orderId: { type: "string" } },
          required: ["orderId"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "list_customer_orders",
        title: "List Customer Orders",
        description:
          "List hardware onboarding kits and swag orders associated with a customer email.",
        annotations: { readOnlyHint: true, destructiveHint: false },
        inputSchema: {
          type: "object",
          properties: { customerEmail: { type: "string", format: "email" } },
          required: ["customerEmail"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
      {
        name: "request_reshipment",
        title: "Request Reshipment",
        description:
          "Queue a replacement shipment for a carrier-lost or damaged package.",
        annotations: { readOnlyHint: false, destructiveHint: true },
        inputSchema: {
          type: "object",
          properties: {
            orderId: { type: "string" },
            reason: { type: "string" },
          },
          required: ["orderId", "reason"],
        },
        firstSeenAt: TOOL_SEEN_AT,
      },
    ],
  },
];
