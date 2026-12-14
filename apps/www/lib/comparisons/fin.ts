import type { Comparison } from "./types";

export const fin: Comparison = {
  slug: "fin",
  competitor: "Fin",
  category: "saas",
  title: "Fin AI alternative with flat pricing, BYOK and feedback built in",
  description:
    "Kaneo is a Fin AI alternative with flat monthly pricing ($10/$40/$120), unlimited seats from Growth, $0 unlimited BYOK AI replies, and native feedback, roadmap, changelog, status page and projects.",
  summary:
    "Grounded AI support agent, shared inbox, help center, feedback boards and projects — with no $0.99 per-outcome fee.",
  heading: "A Fin AI alternative without the $0.99 per-outcome tax",
  subheading:
    "Fin by Intercom charges $0.99 per AI resolution on top of Intercom helpdesk seats ($19+/seat/mo), $100/mo Pro add-ons and $29/seat Copilot. Kaneo delivers a grounded AI customer agent, shared inbox, help center, status page, feedback boards, roadmap, changelog and project boards at a flat monthly price — with $0 unlimited BYOK replies.",
  verdict:
    "Kaneo is a strong Fin AI alternative for software and service teams that want predictable costs, omnichannel AI support, and a closed support-to-product loop. Plans start at $10 a month ($8 billed yearly), Growth is $40 a month ($32 yearly) for unlimited members and 5,000 AI replies, Business is $120 a month ($96 yearly) for 20,000 AI replies, and bringing your own OpenAI, Anthropic or OpenRouter key makes AI replies unlimited at $0. Kaneo ships Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, visual DAG workflows, Live QA Monitors, Staged Canary Releases, and Conversational Operator in the Admin UI and REST API. Fin is the stronger pick if you need Intercom's large legacy app marketplace or deep outbound marketing campaigns.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Fin is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud; OAuth SSO with back-channel logout on Enterprise. Fin SSO depends on Intercom Expert or your connected helpdesk",
    pricing:
      "Flat $10 / $40 / $120 a month (20% off yearly), $0 unlimited BYOK; Fin is $0.99/outcome plus helpdesk seats and add-ons",
  },
  rows: [
    {
      feature: "AI pricing model",
      kaneo: "1,000–20,000 replies included ($10/1k extra) or $0 BYOK",
      them: "$0.99 per Fin outcome (min. 50/mo)",
    },
    {
      feature: "Helpdesk seat fees",
      kaneo: "Unlimited members from Growth ($40/mo)",
      them: "$19–$132/seat/mo (Intercom) or existing helpdesk",
    },
    {
      feature: "Teammate Copilot pricing",
      kaneo: "Included from Growth ($40/mo)",
      them: "$29/seat/mo add-on (or bundled on higher tiers)",
    },
    {
      feature: "Bring your own LLM key (BYOK)",
      kaneo: "OpenAI, Anthropic & OpenRouter ($0 uncounted)",
      them: false,
    },
    {
      feature: "Pre-launch eval gate, QA Monitors & Staged Releases",
      kaneo: "Mandatory pre-auto evals, Live QA Scorecards & canary releases",
      them: "Simulations & guidance testing",
    },
    {
      feature: "Procedures / Skills & Remote MCP",
      kaneo: "Up to 100 skills & 100 Remote MCP servers w/ UI + API approvals",
      them: "Procedures & Data Connectors (Pro add-ons)",
    },
    {
      feature: "Feedback boards, roadmap & changelog",
      kaneo: true,
      them: false,
    },
    {
      feature: "Status page & project boards",
      kaneo: true,
      them: false,
    },
    {
      feature: "Voice AI, WhatsApp, SMS & social DMs",
      kaneo: "Twilio/SIP/WebRTC Voice, WhatsApp, IG, Messenger, Discord & SMS",
      them: "Available (billed by usage / channel)",
    },
    {
      feature: "Visual DAG workflows, Macros & SLA policies",
      kaneo: "Included in Admin UI + REST API (Business+)",
      them: "Workflows & SLAs on Intercom plans",
    },
  ],
  reasons: [
    {
      title: "No $0.99 per-resolution bill shock",
      body: "At 2,000 AI resolutions a month, Fin costs $1,980 in outcome fees alone before Intercom helpdesk seats ($19–$132/seat), $100/mo Pro add-ons or $29/seat Copilot. Kaneo Growth is $40 a month ($32 billed yearly) with unlimited members and 5,000 included AI replies — or connect your own OpenAI, Anthropic or OpenRouter key in the Admin UI or REST API for $0 unlimited replies.",
    },
    {
      title: "Grounded AI with deterministic guardrails",
      body: "Kaneo's AI customer agent enforces audience-scoped hybrid retrieval, a hard retrieval gate, post-LLM citation checks, quote-only and always-handoff decline topics, a mandatory deterministic eval gate before auto mode activates, and single-use teammate approval tokens for Remote MCP write actions.",
    },
    {
      title: "Close the loop from ticket to shipped feature",
      body: "Fin stops once a conversation closes. Kaneo connects every conversation to voting feedback boards, a public roadmap, engineering project boards, a status page and a changelog that notifies every customer who asked when the fix ships.",
    },
  ],
  migration: {
    body: "Already running Intercom or Zendesk alongside Fin? You can connect your existing helpdesk to share customer context and migrate channels cleanly with zero downtime.",
    href: "/integrations/helpdesk",
    linkText: "Read the helpdesk coexistence guide",
  },
  honestNote:
    "Fin paired with Intercom is the more established choice for enterprises that depend on Intercom's 400+ third-party app marketplace, outbound product tours and email marketing series, or an existing multi-year Intercom investment. Kaneo focuses on unified omnichannel support (web chat, 4 native mobile SDKs, email, portal, Voice AI, WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, Slack, and GitHub), visual DAG workflows, macros, SLA policies, Live QA Monitors, Staged Canary Releases, Conversational Operator, and closing the feedback-to-changelog loop without seat or per-outcome taxes.",
  faq: [
    {
      question: "How much cheaper is Kaneo than Fin AI at scale?",
      answer:
        "Fin charges $0.99 per AI resolution plus helpdesk seats ($19 to $132/seat/mo on Intercom), $100/mo Pro add-ons and $29/seat Copilot. Kaneo Growth is $40 a month ($32 yearly) for unlimited members and 5,000 AI replies, and Business is $120 a month ($96 yearly) for 20,000 AI replies. Extra replies are $10 per 1,000, and replies using your own OpenAI, Anthropic or OpenRouter key are unlimited at $0.",
    },
    {
      question:
        "Does Kaneo have procedures, connectors and pre-launch testing like Fin?",
      answer:
        "Yes. Kaneo ships named Skills/Procedures with scoped tools, guidance rules, quote-only and always-handoff decline topics, up to 100 Remote MCP connectors with single-use human approval tokens, and a mandatory deterministic eval run before enabling auto mode on a channel.",
    },
    {
      question: "What does Kaneo include that Fin does not?",
      answer:
        "Feedback boards with duplicate merging, a public roadmap, a changelog that notifies voters when requests ship, a public status page, engineering project boards with GitHub/GitLab/Gitea sync, and unlimited BYOK model support.",
    },
    {
      question:
        "Can I use Kaneo alongside Intercom or Zendesk before switching?",
      answer:
        "Yes. Connect Intercom, Zendesk, Salesforce, HubSpot or Freshdesk to pull customer context and sync feedback notes while running Draft-mode AI checks, then move channels over whenever your team is ready.",
    },
    {
      question: "Does Kaneo support voice AI or WhatsApp like Fin?",
      answer:
        "Yes. Kaneo ships grounded Voice AI over Twilio, SIP, and WebRTC (with HMAC-SHA1 X-Twilio-Signature verification, XML-escaped TwiML turns, inbox transcripts, and 1-click human handoff) alongside WhatsApp Business, Instagram DM, Facebook Messenger, Discord, and Twilio SMS — in addition to the embeddable website widget, 4 native mobile SDKs (Swift, Android, Flutter, React Native), two-way DKIM email, customer portal, GitHub issues, and Slack Q&A.",
    },
  ],
  related: ["intercom", "zendesk", "front", "crisp"],
  guides: [
    {
      label: "AI customer support pricing",
      href: "/guides/ai-customer-support-pricing",
    },
    {
      label: "AI support agent on your own docs",
      href: "/guides/ai-support-agent-on-your-own-docs",
    },
  ],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Fin pricing", href: "https://fin.ai/pricing" },
    { label: "Intercom pricing", href: "https://www.intercom.com/pricing" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
