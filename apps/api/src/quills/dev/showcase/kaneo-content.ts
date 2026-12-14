// Synthetic Kaneo workspace project, label, task, and billing credit fixtures.
import { AI_ENGINE_TASKS, CORE_PLATFORM_TASKS } from "./kaneo-tasks-content";

export type ShowcaseTaskStatus = "to-do" | "in-progress" | "in-review" | "done";
export type ShowcaseTaskPriority = "urgent" | "high" | "medium" | "low";

export interface ShowcaseLabelSpec {
  name: string;
  color: string;
}

export interface ShowcaseTaskCommentSpec {
  hoursAgo: number;
  content: string;
}

export interface ShowcaseTimeEntrySpec {
  daysAgo: number;
  durationMinutes: number;
  description: string;
}

export interface ShowcaseTaskSpec {
  title: string;
  description: string;
  status: ShowcaseTaskStatus;
  priority: ShowcaseTaskPriority;
  assigned: boolean;
  startDaysFromNow?: number;
  dueDaysFromNow?: number;
  labels: string[];
  comments: ShowcaseTaskCommentSpec[];
  timeEntries: ShowcaseTimeEntrySpec[];
}

export interface ShowcaseProjectSpec {
  name: string;
  slug: string;
  icon: string;
  description: string;
  position: number;
  tasks: readonly ShowcaseTaskSpec[];
}

export interface BillingCreditLedgerSeed {
  key: string;
  delta: number;
  reason: string;
  daysAgo: number;
}

export const SHOWCASE_LABELS: readonly ShowcaseLabelSpec[] = [
  { name: "Bug", color: "#ef4444" },
  { name: "Feature", color: "#6366f1" },
  { name: "AI Ops", color: "#8b5cf6" },
  { name: "Enterprise", color: "#0ea5e9" },
  { name: "Security", color: "#f59e0b" },
  { name: "Performance", color: "#10b981" },
];

export const BILLING_CREDIT_LEDGER_SEEDS: readonly BillingCreditLedgerSeed[] = [
  { key: "pack-1", delta: 1000, reason: "creem_ai_replies_1000", daysAgo: 12 },
  { key: "pack-2", delta: 1000, reason: "creem_ai_replies_1000", daysAgo: 5 },
  { key: "usage-1", delta: -500, reason: "overage_consumption", daysAgo: 2 },
];

export const SHOWCASE_BILLING_AI_REPLY_CREDITS =
  BILLING_CREDIT_LEDGER_SEEDS.reduce((sum, entry) => sum + entry.delta, 0);

const SDK_TASKS: readonly ShowcaseTaskSpec[] = [
  {
    title: "Keep browser widget bundle under 15 KB gzipped budget",
    description:
      "Audit Rollup tree-shaking and lazy-load markdown preview chunks so `pnpm perf:bundle` stays comfortably below the 15,360 B ceiling.",
    status: "in-progress",
    priority: "high",
    assigned: true,
    startDaysFromNow: -2,
    dueDaysFromNow: 3,
    labels: ["Performance"],
    comments: [
      {
        hoursAgo: 11,
        content:
          "Current gzipped entry is 13.8 KB after deferring emoji picker assets.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 1,
        durationMinutes: 70,
        description: "Analyzed widget chunk graph and trimmed icon imports",
      },
    ],
  },
  {
    title: "Fix mobile soft keyboard overlapping reply composer on iOS 18",
    description:
      "Subscribe to `visualViewport` resize events inside the embedded messenger iframe and adjust safe-area bottom inset smoothly.",
    status: "in-review",
    priority: "urgent",
    assigned: true,
    startDaysFromNow: -3,
    dueDaysFromNow: 1,
    labels: ["Bug"],
    comments: [
      {
        hoursAgo: 5,
        content:
          "Verified on iPhone 16 Pro Safari and WKWebView; send button stays pinned 12px above keyboard toolbar.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 2,
        durationMinutes: 105,
        description: "Debugged visualViewport offset in iOS WKWebView",
      },
    ],
  },
  {
    title:
      "Verify HMAC-SHA256 visitor identify tokens with key rotation window",
    description:
      "Allow dual active widget secrets for 24 hours during secret rotation so live mobile apps do not lose verified sessions.",
    status: "to-do",
    priority: "high",
    assigned: true,
    dueDaysFromNow: 5,
    labels: ["Security", "Enterprise"],
    comments: [],
    timeEntries: [],
  },
  {
    title: "Add offline draft queue with retry banner in React Native SDK",
    description:
      "Persist unsent customer messages in AsyncStorage and flush automatically once network reachability returns.",
    status: "to-do",
    priority: "medium",
    assigned: false,
    dueDaysFromNow: 11,
    labels: ["Feature"],
    comments: [],
    timeEntries: [],
  },
  {
    title: "Publish Swift & Kotlin push notification token registration guides",
    description:
      "Document APNs and FCM device registration endpoints with end-to-end sample apps and error-handling snippets.",
    status: "done",
    priority: "medium",
    assigned: true,
    startDaysFromNow: -9,
    dueDaysFromNow: -1,
    labels: ["Feature"],
    comments: [
      {
        hoursAgo: 28,
        content:
          "Docs live in Help Center and verified against Swift 6 and Kotlin 2.1 sample builds.",
      },
    ],
    timeEntries: [
      {
        daysAgo: 4,
        durationMinutes: 90,
        description: "Authored APNs/FCM integration guides and sample snippets",
      },
    ],
  },
  {
    title: "Support custom dark-mode CSS variables in widget launcher",
    description:
      "Inherit host page color-scheme preference cleanly while honoring workspace `brandingConfig` overrides.",
    status: "done",
    priority: "low",
    assigned: true,
    startDaysFromNow: -15,
    dueDaysFromNow: -6,
    labels: ["Feature"],
    comments: [],
    timeEntries: [
      {
        daysAgo: 8,
        durationMinutes: 60,
        description: "Added CSS custom property tokens to widget shadow root",
      },
    ],
  },
];

export const SHOWCASE_PROJECTS: readonly ShowcaseProjectSpec[] = [
  {
    name: "Albus Core Platform",
    slug: "core",
    icon: "Layers",
    description:
      "Core workspace API, realtime WebSockets, role permissions, and multi-tenant PostgreSQL storage.",
    position: 0,
    tasks: CORE_PLATFORM_TASKS,
  },
  {
    name: "Customer AI Engine",
    slug: "ai",
    icon: "Bot",
    description:
      "Autonomous support agent Quinn, guardrails, staged release rollouts, remote MCP connectors, and QA monitors.",
    position: 1,
    tasks: AI_ENGINE_TASKS,
  },
  {
    name: "Widget & Mobile SDK",
    slug: "sdk",
    icon: "Smartphone",
    description:
      "Embeddable customer portal widget, HMAC identity verification, and native Android/iOS/Flutter SDKs.",
    position: 2,
    tasks: SDK_TASKS,
  },
];
