import type { OfficeHoursInterval } from "../../../database/quills/schema/office-hours";
import type {
  StatusComponentStatus,
  StatusIncidentImpact,
  StatusIncidentStatus,
} from "../../../database/quills/schema/status";

export const DEMO_TEAMS = [
  {
    name: "Support",
    color: "#3b82f6",
    description: "Frontline customer support and triage.",
    isDefault: true,
    assignmentMethod: "balanced" as const,
  },
  {
    name: "Billing & Finance",
    color: "#10b981",
    description: "Invoices, refunds, proration, and enterprise procurement.",
    isDefault: false,
    assignmentMethod: "round_robin" as const,
  },
  {
    name: "Platform Engineering",
    color: "#8b5cf6",
    description: "Tier-3 escalations, SSO/SAML, API webhooks, and reliability.",
    isDefault: false,
    assignmentMethod: "manual" as const,
  },
];

export const DEMO_TAGS = [
  {
    name: "VIP",
    color: "#f59e0b",
    description: "Enterprise or strategic account",
  },
  {
    name: "Billing Refund",
    color: "#10b981",
    description: "Refund or credit request",
  },
  {
    name: "Enterprise SSO",
    color: "#6366f1",
    description: "SAML / OIDC identity setup",
  },
  {
    name: "Bug Escalation",
    color: "#ef4444",
    description: "Escalated to engineering",
  },
  {
    name: "Status Incident",
    color: "#f97316",
    description: "Related to an active incident",
  },
  {
    name: "Follow Up",
    color: "#06b6d4",
    description: "Awaiting customer confirmation",
  },
];

export const BUSINESS_HOURS_INTERVALS: OfficeHoursInterval[] = [
  1, 2, 3, 4, 5,
].map((day) => ({ day, start: "08:00", end: "18:00" }));

export const SLA_POLICY_SEEDS = [
  {
    name: "Enterprise P1 Critical",
    firstResponseTargetSecs: 900,
    nextResponseTargetSecs: 1800,
    timeToCloseTargetSecs: 14400,
    timeToResolveTargetSecs: 14400,
    pauseOnSnooze: false,
    pauseOnPending: false,
    useOfficeHours: false,
  },
  {
    name: "Business Standard",
    firstResponseTargetSecs: 3600,
    nextResponseTargetSecs: 14400,
    timeToCloseTargetSecs: 86400,
    timeToResolveTargetSecs: 172800,
    pauseOnSnooze: true,
    pauseOnPending: true,
    useOfficeHours: true,
  },
  {
    name: "Community Best-Effort",
    firstResponseTargetSecs: 28800,
    nextResponseTargetSecs: 86400,
    timeToCloseTargetSecs: 432000,
    timeToResolveTargetSecs: 604800,
    pauseOnSnooze: true,
    pauseOnPending: true,
    useOfficeHours: true,
  },
] as const;

export const HC_LOCALE_CHROME = {
  fr: {
    homepageTitle: "Comment pouvons-nous vous aider ?",
    homepageDescription:
      "Parcourez notre base de connaissances ou recherchez un guide produit.",
    searchPlaceholder: "Rechercher des articles et guides...",
  },
  es: {
    homepageTitle: "¿Cómo podemos ayudarte?",
    homepageDescription:
      "Explora nuestra base de conocimientos o busca guías de configuración.",
    searchPlaceholder: "Buscar artículos y guías...",
  },
  de: {
    homepageTitle: "Wie können wir Ihnen helfen?",
    homepageDescription:
      "Durchsuchen Sie unsere Wissensdatenbank oder stöbern Sie in Kategorien.",
    searchPlaceholder: "Artikel und Anleitungen durchsuchen...",
  },
} as const;

export const HC_SYNONYM_SEEDS = [
  { term: "invoice", synonyms: ["bill", "receipt", "billing", "statement"] },
  { term: "sso", synonyms: ["saml", "okta", "oidc", "single sign-on"] },
  { term: "webhook", synonyms: ["callback", "event hook", "http push"] },
  { term: "refund", synonyms: ["chargeback", "credit", "proration"] },
  { term: "permissions", synonyms: ["rbac", "roles", "access control"] },
  { term: "api key", synonyms: ["token", "bearer", "secret key"] },
];

export const HC_SEARCH_QUERY_SEEDS = [
  {
    query: "SAML SSO setup",
    locale: "en",
    resultsCount: 4,
    clicks: 6,
    total: 8,
  },
  {
    query: "webhook signature verification",
    locale: "en",
    resultsCount: 3,
    clicks: 5,
    total: 6,
  },
  {
    query: "reset workspace password",
    locale: "en",
    resultsCount: 5,
    clicks: 4,
    total: 5,
  },
  {
    query: "billing refund policy",
    locale: "en",
    resultsCount: 3,
    clicks: 3,
    total: 4,
  },
  {
    query: "change seat plan",
    locale: "en",
    resultsCount: 2,
    clicks: 0,
    total: 4,
  },
  {
    query: "configure custom domain",
    locale: "en",
    resultsCount: 2,
    clicks: 0,
    total: 3,
  },
  {
    query: "SCIM user provisioning",
    locale: "en",
    resultsCount: 0,
    clicks: 0,
    total: 5,
  },
  {
    query: "EU data residency",
    locale: "de",
    resultsCount: 0,
    clicks: 0,
    total: 4,
  },
  {
    query: "HIPAA BAA compliance",
    locale: "en",
    resultsCount: 0,
    clicks: 0,
    total: 3,
  },
  {
    query: "export audit log CSV",
    locale: "fr",
    resultsCount: 0,
    clicks: 0,
    total: 3,
  },
];

export const STATUS_GROUPS_AND_COMPONENTS: Array<{
  group: string;
  components: Array<{
    name: string;
    description: string;
    status: StatusComponentStatus;
  }>;
}> = [
  {
    group: "Core Platform",
    components: [
      {
        name: "Core API",
        description: "Public REST & OpenAPI endpoints, webhooks, and auth.",
        status: "operational",
      },
      {
        name: "Realtime WebSockets",
        description: "Live inbox updates, presence, and board sync.",
        status: "operational",
      },
    ],
  },
  {
    group: "AI & Automation",
    components: [
      {
        name: "AI Customer Agent",
        description:
          "Autonomous ticket replies, QA grading, and RAG retrieval.",
        status: "operational",
      },
    ],
  },
  {
    group: "Channels & Portal",
    components: [
      {
        name: "Voice & Messaging Gateway",
        description:
          "Twilio Voice/SMS, WhatsApp, Instagram, Messenger, and Discord.",
        status: "operational",
      },
      {
        name: "Customer Portal",
        description:
          "Public feedback boards, Help Center, Changelog, and Status Page.",
        status: "operational",
      },
    ],
  },
];

export const STATUS_HISTORY_INCIDENTS: Array<{
  title: string;
  impact: StatusIncidentImpact;
  daysAgoStart: number;
  durationMins: number;
  componentName: string;
  componentStatus: StatusComponentStatus;
  updates: Array<{
    status: StatusIncidentStatus;
    offsetMins: number;
    body: string;
  }>;
}> = [
  {
    title: "Elevated latency on AI Customer Agent inference",
    impact: "minor",
    daysAgoStart: 12,
    durationMins: 48,
    componentName: "AI Customer Agent",
    componentStatus: "degraded_performance",
    updates: [
      {
        status: "investigating",
        offsetMins: 0,
        body: "We are observing elevated p95 response latency on AI Customer Agent replies.",
      },
      {
        status: "identified",
        offsetMins: 18,
        body: "Root cause isolated to upstream embedding pool saturation; traffic is shifting to secondary capacity.",
      },
      {
        status: "monitoring",
        offsetMins: 34,
        body: "Latency has returned below 800ms across all regions. Monitoring queue depth.",
      },
      {
        status: "resolved",
        offsetMins: 48,
        body: "All AI Customer Agent replies and QA graders are operating normally.",
      },
    ],
  },
  {
    title: "Intermittent WebSocket disconnects in EU-West",
    impact: "major",
    daysAgoStart: 37,
    durationMins: 65,
    componentName: "Realtime WebSockets",
    componentStatus: "partial_outage",
    updates: [
      {
        status: "investigating",
        offsetMins: 0,
        body: "Customers in EU-West may see live inbox banners reconnecting intermittently.",
      },
      {
        status: "identified",
        offsetMins: 22,
        body: "Identified a misconfigured edge load-balancer idle timeout after a routine deploy.",
      },
      {
        status: "resolved",
        offsetMins: 65,
        body: "Edge configuration has been rolled back and WebSocket session stability is restored.",
      },
    ],
  },
];

export const STATUS_TEMPLATE_SEEDS = [
  {
    name: "API Latency & Elevated Error Rate",
    title: "Elevated error rates on Core API",
    impact: "major" as StatusIncidentImpact,
    componentNames: ["Core API", "Customer Portal"],
    body: "We are investigating an elevated rate of HTTP 5xx responses on Core API endpoints. Our engineering team is actively reviewing telemetry and will share an update within 15 minutes.",
  },
  {
    name: "AI Assistant Degraded Grounding",
    title: "Delayed AI Customer Agent responses",
    impact: "minor" as StatusIncidentImpact,
    componentNames: ["AI Customer Agent"],
    body: "Some workspaces are experiencing slower AI Customer Agent drafts and automated replies. Human inbox messaging and ticket creation are unaffected.",
  },
  {
    name: "Scheduled Database Maintenance Window",
    title: "Planned PostgreSQL maintenance window",
    impact: "maintenance" as StatusIncidentImpact,
    componentNames: ["Core API", "Realtime WebSockets"],
    body: "We will perform routine PostgreSQL index optimization and security patching. Brief read-only windows of under 60 seconds may occur during the switchover.",
  },
];

export const STATUS_SUBSCRIBER_SEEDS = [
  {
    name: "Acme Ops Alerts",
    email: "ops-alerts@acme.example",
    scope: "page" as const,
    source: "self_serve" as const,
    unsubscribed: false,
  },
  {
    name: "Northstar SRE",
    email: "sre@northstar.example",
    scope: "page" as const,
    source: "admin" as const,
    unsubscribed: false,
  },
  {
    name: "Globex On-Call",
    email: "platform-oncall@globex.example",
    scope: "components" as const,
    source: "self_serve" as const,
    unsubscribed: false,
  },
  {
    name: "Initech IT Security",
    email: "it-security@initech.example",
    scope: "page" as const,
    source: "csv_import" as const,
    unsubscribed: false,
  },
  {
    name: "Umbrella Status Bot",
    email: "status-bot@umbrella.example",
    scope: "page" as const,
    source: "csv_import" as const,
    unsubscribed: false,
  },
  {
    name: "Stark DevOps",
    email: "devops@stark.example",
    scope: "page" as const,
    source: "self_serve" as const,
    unsubscribed: true,
  },
];
