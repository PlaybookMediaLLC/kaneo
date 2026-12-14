import { brand, brandText } from "@kaneo/branding";
import { ArrowUpRight } from "lucide-react";
import { SectionEyebrow, SectionSplitHeading } from "@/components/editorial";

const name = brand.name;
const widgetPkg = brandText("@quills/widget");

type ReasonItem = {
  number: string;
  title: string;
  body: string;
  href: string;
  tag: string;
};

const reasons: ReasonItem[] = [
  {
    number: "01",
    tag: "FLYWHEEL",
    title: "One AI flywheel: Train, Test, Deploy, Analyze",
    body: `Run knowledge ingestion, deterministic pre-launch evals, omnichannel deployment, and gap analysis inside one ${name} workspace.`,
    href: "/capabilities",
  },
  {
    number: "02",
    tag: "GROUNDING",
    title: "Hard retrieval gates & verified citations",
    body: "Audience-scoped hybrid search blocks hallucinated answers when no qualifying source exists and checks citations before replying.",
    href: "/ai-engine",
  },
  {
    number: "03",
    tag: "PROCEDURES",
    title: "Multi-step procedures & remote MCP approvals",
    body: "Give the AI agent named skills and external MCP tools with lookup, ask, or auto-write policies and single-use human approval tokens.",
    href: "/product/procedures",
  },
  {
    number: "04",
    tag: "SAFETY & QA",
    title: "Pre-auto evals, live QA scorecards & canary releases",
    body: "Gate auto mode with deterministic evals, grade closed threads with weighted QA scorecards, and ship canary rollouts with 1-click rollback.",
    href: "/product/testing",
  },
  {
    number: "05",
    tag: "CHANNELS",
    title: "Web, email, voice AI, WhatsApp, IG, Discord, SMS & SDKs",
    body: "Unify web chat, DKIM email, portal, Voice AI (Twilio/SIP/WebRTC), WhatsApp, Instagram, Messenger, Discord, SMS, Slack, GitHub, and 4 mobile SDKs.",
    href: "/channels",
  },
  {
    number: "06",
    tag: "ECOSYSTEM",
    title: "Standalone helpdesk or alongside your stack",
    body: "Connect Linear, Jira, GitHub, Stripe, Slack, Zendesk, Intercom, HubSpot, Salesforce, or custom remote MCP servers.",
    href: "/integrations",
  },
  {
    number: "07",
    tag: "FLAT PRICING",
    title: "Zero per-seat fees from Growth up",
    body: "Invite support, product, and engineering into the same queue with predictable workspace tiers starting at $10/month.",
    href: "/pricing",
  },
  {
    number: "08",
    tag: "UNLIMITED BYOK",
    title: "No $0.99/outcome surprise bills",
    body: "Use generous included monthly AI replies, $10/1,000 top-ups, or plug in your own OpenAI/Anthropic key for $0 unlimited replies.",
    href: "/roi-calculator",
  },
  {
    number: "09",
    tag: "TRUST & RLS",
    title: "PostgreSQL RLS, OAuth SSO & GDPR tooling",
    body: "Row-level workspace isolation, expiring scoped API keys, immutable audit logs, data export/erasure, and dedicated EU Enterprise hosting.",
    href: "/security",
  },
  {
    number: "10",
    tag: "AGENTIC DX",
    title: "Shipped CLI, 22-tool MCP server & 960+ OpenAPI endpoints",
    body: `Run setup --plan, docs import, widget snippet, ai evals run, and conversations search from your terminal or coding agent alongside MCP and ${widgetPkg}.`,
    href: "/cli",
  },
  {
    number: "11",
    tag: "FEEDBACK LOOP",
    title: "Close the loop from ticket to verified release",
    body: "Autopilot spots requests in support threads, merges duplicates, links project tasks, and notifies every voter when the fix ships.",
    href: "/product/feedback",
  },
  {
    number: "12",
    tag: "SELF-SERVICE",
    title: "Multi-brand help centers, portals & status pages",
    body: "Publish localized help centers and live status pages on your own domains, feeding fresh answers back into the AI agent.",
    href: "/product/help-center",
  },
];

export function ReasonsSection() {
  return (
    <section
      id="reasons"
      aria-labelledby="reasons-title"
      className="border-t border-border py-20 md:py-28"
    >
      <SectionEyebrow
        left="12 REASONS TEAMS SWITCH"
        right={`WHY ${name.toUpperCase()}`}
        accent
      />
      <SectionSplitHeading
        id="reasons-title"
        lead="12 reasons teams switch"
        accent="from legacy seat-and-outcome stacks"
        description="Every link below maps to real shipped infrastructure across support, grounded AI, developer APIs, and product feedback."
        className="mt-6"
      />
      <ol className="mt-12 grid border-t border-l border-border sm:grid-cols-2 lg:grid-cols-3">
        {reasons.map((item) => (
          <li
            key={item.number}
            className="group relative flex flex-col justify-between border-r border-b border-border bg-background p-6 transition-colors hover:bg-stone-50 dark:hover:bg-ink-900"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {item.number} · {item.tag}
                </span>
                <ArrowUpRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </div>
              <h3 className="mt-4 text-[17px] font-medium leading-snug text-foreground">
                <a
                  href={item.href}
                  className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ring"
                >
                  {item.title}
                </a>
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
