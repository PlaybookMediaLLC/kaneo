import type {
  Channel,
  ConversationPriority,
  ConversationStatus,
} from "../../../database/quills/types";

export interface OmniConversationSeed {
  channel: Channel;
  source: string;
  externalSenderId?: string;
  externalThreadKey?: string;
  subject: string;
  status: ConversationStatus;
  priority: ConversationPriority;
  hoursAgo: number;
  assigned: boolean;
  turns: Array<{ sender: "visitor" | "agent"; text: string }>;
}

export const OMNI_CHANNEL_CONVERSATIONS: OmniConversationSeed[] = [
  {
    channel: "whatsapp",
    source: "whatsapp",
    externalSenderId: "+14155550121",
    externalThreadKey: "wa_thread_northstar_01",
    subject: "WhatsApp: Delayed order webhook sync on workspace EU-2",
    status: "open",
    priority: "high",
    hoursAgo: 3,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Hey team! Our WhatsApp order updates stopped syncing to Albus about 20 minutes ago.",
      },
      {
        sender: "agent",
        text: "Checking your webhook delivery queue now — I see three retries queued with HTTP 502 from your staging callback. Can you confirm if your proxy restarted?",
      },
      {
        sender: "visitor",
        text: "Good catch, our nginx ingress just rolled. Can you replay the last 3 failed deliveries?",
      },
    ],
  },
  {
    channel: "whatsapp",
    source: "whatsapp",
    externalSenderId: "+447700900202",
    externalThreadKey: "wa_thread_acme_02",
    subject: "WhatsApp: Requesting multi-currency invoice copy",
    status: "closed",
    priority: "medium",
    hoursAgo: 30,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Hi, can we get our Q4 invoice issued in EUR with our VAT ID included?",
      },
      {
        sender: "agent",
        text: "Yes! I updated your billing profile with the VAT ID and sent the reissued EUR PDF invoice to your finance inbox.",
      },
    ],
  },
  {
    channel: "instagram",
    source: "instagram",
    externalSenderId: "ig_user_884102",
    externalThreadKey: "ig_dm_studio_01",
    subject: "Instagram DM: Early access to custom domain SSL",
    status: "open",
    priority: "medium",
    hoursAgo: 5,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Saw your launch reel! Does the self-hosted plan include automatic SSL for help.ourbrand.example?",
      },
      {
        sender: "agent",
        text: "Yes — custom Help Center and Portal domains provision TLS automatically once the CNAME points to your workspace.",
      },
      { sender: "visitor", text: "Awesome, can you send the DNS setup doc?" },
    ],
  },
  {
    channel: "instagram",
    source: "instagram",
    externalSenderId: "ig_user_993214",
    externalThreadKey: "ig_dm_creator_02",
    subject: "Instagram DM: Dark mode branding tokens on customer portal",
    status: "closed",
    priority: "low",
    hoursAgo: 44,
    assigned: false,
    turns: [
      {
        sender: "visitor",
        text: "Quick question: can we set separate brand accent colors for light and dark portal modes?",
      },
      {
        sender: "agent",
        text: "Definitely! Under Settings > Portal > Branding you can customize primary colors independently for light and dark themes.",
      },
    ],
  },
  {
    channel: "facebook_messenger",
    source: "facebook_messenger",
    externalSenderId: "fb_psid_550120",
    externalThreadKey: "fb_msg_retail_01",
    subject: "Messenger: Chargeback refund policy for duplicate seat upgrade",
    status: "open",
    priority: "urgent",
    hoursAgo: 6,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "We accidentally clicked annual upgrade twice and see two pending charges of $1,200 on our corporate card.",
      },
      {
        sender: "agent",
        text: "I see the duplicate authorization on invoice INV-4910. I am flagging Billing & Finance to void the second charge immediately.",
      },
      {
        sender: "visitor",
        text: "Thanks — please confirm once the refund receipt is generated.",
      },
    ],
  },
  {
    channel: "facebook_messenger",
    source: "facebook_messenger",
    externalSenderId: "fb_psid_661098",
    externalThreadKey: "fb_msg_agency_02",
    subject: "Messenger: Adding 3 external client collaborators",
    status: "snoozed",
    priority: "low",
    hoursAgo: 52,
    assigned: false,
    turns: [
      {
        sender: "visitor",
        text: "Can agency clients view only their own tickets without seeing other customers' boards?",
      },
      {
        sender: "agent",
        text: "Yes, use Segments to restrict private boards and help collections per client account. Let me know if you want a walkthrough.",
      },
    ],
  },
  {
    channel: "discord",
    source: "discord",
    externalSenderId: "discord_441029384756",
    externalThreadKey: "discord_ch_901234",
    subject: "Discord: MCP connector tool timeout on large order history",
    status: "open",
    priority: "high",
    hoursAgo: 8,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Hey folks, our custom MCP connector times out at 10s when the customer agent fetches >500 orders.",
      },
      {
        sender: "agent",
        text: "We recommend adding a `limit` parameter (default 20) to your MCP tool schema so the agent paginates quickly within the 8s budget.",
      },
      {
        sender: "visitor",
        text: "Makes sense — does the connector support cursor pagination parameters?",
      },
    ],
  },
  {
    channel: "discord",
    source: "discord",
    externalSenderId: "discord_778192038475",
    externalThreadKey: "discord_ch_901299",
    subject: "Discord: Self-hosted Docker Compose without Redis",
    status: "closed",
    priority: "low",
    hoursAgo: 60,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Do we need Redis for a single-instance self-hosted Albus deployment?",
      },
      {
        sender: "agent",
        text: "No — Redis is completely optional and only needed when fanning out WebSockets across multiple API replicas.",
      },
    ],
  },
  {
    channel: "sms",
    source: "sms",
    externalSenderId: "+13125550164",
    externalThreadKey: "sms_thread_fieldops_01",
    subject: "SMS: Urgent API key rotation lockout after team offboarding",
    status: "open",
    priority: "urgent",
    hoursAgo: 2,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "URGENT: We revoked an engineer's API key and our CI webhook sync started returning 403.",
      },
      {
        sender: "agent",
        text: "Create a scoped workspace API key under Settings > API Keys with `quills:write` and swap the bearer token in CI. Let me know if you need help verifying.",
      },
    ],
  },
  {
    channel: "sms",
    source: "sms",
    externalSenderId: "+12065550148",
    externalThreadKey: "sms_thread_logistics_02",
    subject: "SMS: Confirming status page maintenance window time",
    status: "closed",
    priority: "low",
    hoursAgo: 20,
    assigned: false,
    turns: [
      {
        sender: "visitor",
        text: "Will this weekend's PostgreSQL maintenance interrupt inbound SMS alerts?",
      },
      {
        sender: "agent",
        text: "Inbound webhooks queue automatically during the brief switchover window (<60s), so no messages will be lost.",
      },
    ],
  },
  {
    channel: "email",
    source: "email",
    subject: "Enterprise SOC 2 Type II report & DPA countersignature",
    status: "open",
    priority: "high",
    hoursAgo: 9,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Hello Security Team, could you share your latest SOC 2 Type II bridge letter and subprocessor list for our annual vendor review?",
      },
      {
        sender: "agent",
        text: "Attached is our current security pack including the SOC 2 Type II report, DPA template, and EU/US subprocessor register.",
      },
    ],
  },
  {
    channel: "email",
    source: "email",
    subject: "SAML 2.0 Okta group-to-role claim mapping question",
    status: "open",
    priority: "medium",
    hoursAgo: 18,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "We want Okta group `albus-admins` to map automatically to workspace admins on first SSO sign-in.",
      },
      {
        sender: "agent",
        text: "You can configure Claim Role Rules under Settings > Authentication > SSO Claim Mapping to match `groups contains albus-admins`.",
      },
    ],
  },
  {
    channel: "github",
    source: "github",
    subject:
      "GitHub #412: TypeScript SDK strict mode error on PaginationCursor",
    status: "open",
    priority: "medium",
    hoursAgo: 14,
    assigned: false,
    turns: [
      {
        sender: "visitor",
        text: "Upgrading `@kaneo/libs` to 2.4 triggers `exactOptionalPropertyTypes` on `nextCursor?: string`.",
      },
      {
        sender: "agent",
        text: "Thanks for the repro! We are widening the optional cursor union to `string | null | undefined` in the next patch.",
      },
    ],
  },
  {
    channel: "messenger",
    source: "slack",
    subject: "Slack Connect (#acme-support): Weekly SLA attainment review",
    status: "open",
    priority: "medium",
    hoursAgo: 7,
    assigned: true,
    turns: [
      {
        sender: "visitor",
        text: "Sharing from #acme-support: our team loved the 99.4% first-response SLA attainment last month. Can we add a Slack alert when a P1 approaches 10m?",
      },
      {
        sender: "agent",
        text: "Yes! We can pair the Enterprise P1 Critical SLA policy with the VIP Ticket Auto-Triage workflow to notify your Slack channel.",
      },
    ],
  },
];
