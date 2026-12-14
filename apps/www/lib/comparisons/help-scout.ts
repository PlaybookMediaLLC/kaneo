import type { Comparison } from "./types";

export const helpScout: Comparison = {
  slug: "help-scout",
  competitor: "Help Scout",
  category: "saas",
  title: "Help Scout alternative that closes the loop",
  description:
    "Kaneo is a Help Scout alternative with a shared inbox, help center, AI assistant, feedback boards and a changelog that tells customers when you ship. From $10.",
  summary:
    "Shared inbox and docs like Help Scout, plus feedback, roadmap and status.",
  heading: "The Help Scout alternative that closes the feedback loop",
  subheading:
    "Help Scout is a shared inbox with Docs sites and an AI agent, Envoy, billed per resolution. Kaneo gives you a shared inbox, help center and AI assistant with no per-resolution fee, plus feedback boards, a changelog and a status page.",
  verdict:
    "Kaneo is a good Help Scout alternative for teams that want an omnichannel inbox (email, chat, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, SMS) plus feedback, roadmap, Help Center authoring, and status page incident management in one place. Every Kaneo plan has the inbox, help center, AI assistant, feedback tools and status page, from $10 a month ($8 billed yearly), with visual DAG workflows, macros, and SLA policies in the Admin UI and REST API. Help Scout has a free plan for up to 5 users if you only need a lightweight shared inbox.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Help Scout is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Help Scout lists SSO on its Pro plan",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "User pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$25 to $75/user/mo, annual",
    },
    {
      feature: "Free option",
      kaneo: "14-day trial, no card",
      them: "Free plan, up to 5 users",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "$0.75 per resolution",
    },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Pro plan",
    },
    {
      feature: "Help center",
      kaneo: "Every plan",
      them: "1 to 5 Docs sites by plan",
    },
    {
      feature: "WhatsApp, Instagram, Messenger & Voice AI",
      kaneo: "Included (plus Discord, SMS & Voice AI)",
      them: "Standard and up (social only)",
    },
    {
      feature: "Feedback boards, roadmap, changelog",
      kaneo: true,
      them: false,
    },
    { feature: "Status page", kaneo: true, them: false },
  ],
  reasons: [
    {
      title: "No per-resolution AI bill",
      body: "Envoy costs $0.75 per resolution once the free period for new accounts ends. Kaneo charges no per-resolution fee. Every plan includes 1,000 to 20,000 AI replies a month, and replies on your own OpenAI, Anthropic or OpenRouter key are unlimited.",
    },
    {
      title: "A flat price, not per user",
      body: "Help Scout runs $25 to $75 per user a month billed annually. Kaneo Growth is $40 a month ($32 billed yearly) for unlimited members, so a 5-person team pays $32 a month instead of $125 on Help Scout's $25 plan. The help center, AI assistant, feedback boards and status page are on every plan.",
    },
    {
      title: "Feedback that closes the loop",
      body: "Requests spotted in conversations become feedback posts with votes. When you ship, the changelog notifies subscribers and the customers who asked.",
    },
  ],
  honestNote:
    "Help Scout's inbox has over a decade of email-first polish and includes a free plan for up to 5 users and 1 Docs site. Kaneo ships WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, Voice AI, visual DAG workflows, macros, SLA policies, Live QA Monitors, Staged Releases, and Conversational Operator across both the Admin UI and REST API, plus feedback boards, roadmap, changelog, and status page. If you specifically want a free tier for a small email-only inbox, Help Scout is a good choice.",
  faq: [
    {
      question: "What does Kaneo add on top of a shared inbox?",
      answer:
        "A help center, an AI assistant, a customer portal and a status page, plus feedback boards with votes, a public roadmap and a changelog that notifies the customers who asked. All of it is on every plan.",
    },
    {
      question: "How does Help Scout's AI pricing work?",
      answer:
        "Envoy, Help Scout's AI agent, is an add-on at $0.75 per resolution, with three months of free resolutions for new accounts and an optional monthly spending cap. Kaneo's assistant has no per-resolution fee. Plans include 1,000 to 20,000 AI replies a month, extra replies are $10 per 1,000, and replies on your own OpenAI, Anthropic or OpenRouter key are not counted.",
    },
    {
      question: "Does Kaneo have a free plan like Help Scout?",
      answer:
        "No. Kaneo has a 14-day free trial with no credit card, then Starter is $10 a month ($8 billed yearly) for two members and Growth is $40 a month ($32 billed yearly) for unlimited members. Help Scout's free plan covers up to 5 users and 1 Docs site.",
    },
    {
      question: "Does Help Scout support SSO?",
      answer:
        "Help Scout lists SSO on its Pro plan, which is $75 per user a month billed annually with a 10-user minimum. Kaneo includes SSO with your identity provider on Enterprise, which is custom priced. Kaneo Cloud plans use Google, GitHub or Discord sign-in, or email codes.",
    },
  ],
  related: ["front", "zendesk", "crisp", "intercom"],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Help Scout pricing", href: "https://www.helpscout.com/pricing/" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
