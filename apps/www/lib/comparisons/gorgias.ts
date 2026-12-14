import type { Comparison } from "./types";

export const gorgias: Comparison = {
  slug: "gorgias",
  competitor: "Gorgias",
  category: "saas",
  title: "Gorgias alternative without per-ticket pricing",
  description:
    "Kaneo vs Gorgias: a support suite priced by plan, not per ticket, with a help center, AI assistant, status page and feedback boards. From $10 a month.",
  summary:
    "Flat plans instead of per-ticket pricing, and not tied to ecommerce.",
  heading: "A Gorgias alternative with flat plans, not per-ticket pricing",
  subheading:
    "Gorgias is an ecommerce helpdesk priced by tickets per month, with a deep Shopify sync. Kaneo is a general-purpose support suite with flat plans, AI replies included, and the help center, AI assistant and status page on every plan.",
  verdict:
    "Kaneo is a good Gorgias alternative for SaaS and software teams that would rather pay a flat price than per ticket. Kaneo starts at $10 a month ($8 billed yearly), with AI replies included and no per-resolution fee. If you sell on Shopify and want agents and AI to edit orders and issue refunds from the conversation, Gorgias is built for that and Kaneo is not.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Gorgias is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Gorgias supports Google and Microsoft 365 sign-in",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Pricing",
      kaneo: "Per plan, from $10/mo",
      them: "Per ticket, $10 to $750/mo",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "$0.90 to $1 per automated interaction",
    },
    { feature: "Shopify order actions", kaneo: false, them: true },
    {
      feature: "SMS, voice, WhatsApp, social",
      kaneo:
        "Included (Twilio/SIP/WebRTC Voice, WhatsApp, IG, Messenger, Discord & SMS)",
      them: "Yes, SMS and voice as add-ons",
    },
    {
      feature: "Feedback boards, roadmap, changelog",
      kaneo: true,
      them: false,
    },
    { feature: "Status page", kaneo: true, them: false },
    {
      feature: "Project boards with GitHub and GitLab",
      kaneo: true,
      them: false,
    },
    {
      feature: "Sign-in",
      kaneo: "Email codes, Google, GitHub, Discord, plus SSO on Enterprise",
      them: "Google and Microsoft 365",
    },
  ],
  reasons: [
    {
      title: "No charge per ticket",
      body: "Gorgias plans include 50 to 5,000 tickets a month with a per-ticket overage, and each AI interaction also counts as a ticket. Kaneo plans are not priced by ticket. They include 1,000 to 20,000 AI replies a month, with extra replies at $10 per 1,000.",
    },
    {
      title: "Built for software products",
      body: "GitHub issues as conversations, a Slack agent, a status page, and feedback boards with a roadmap and changelog. Project boards integrate with GitHub and GitLab.",
    },
    {
      title: "Data controls built in",
      body: "Row-level security for support data and GDPR export and erasure are on every plan, and Business adds retention policies. Enterprise is a dedicated instance in the EU with its own database, your own domain and SSO with your identity provider.",
    },
  ],
  honestNote:
    "Gorgias is built for ecommerce. Its two-way Shopify sync lets agents and its AI Agent refund, cancel and edit orders from the conversation, and it also supports BigCommerce, Magento and WooCommerce. Kaneo ships Voice AI, WhatsApp, Instagram DM, Facebook Messenger, Discord, and SMS, but has no native Shopify order management. If you run an online store, Gorgias is the better tool.",
  faq: [
    {
      question: "Is Kaneo a good fit for a Shopify store?",
      answer:
        "Usually not. Kaneo has no Shopify integration and cannot show or edit orders in a conversation. Gorgias is built around that workflow. Kaneo fits software and service businesses better.",
    },
    {
      question: "How does Gorgias pricing work?",
      answer:
        "By tickets per month, not per agent. Plans run from $10 a month for 50 tickets, billed monthly only, to $750 a month for 5,000 tickets billed annually, with overage of $0.36 to $0.40 per ticket. AI Agent costs $0.90 per automated interaction on annual plans or $1.00 on monthly plans.",
    },
    {
      question: "Does Kaneo charge for AI resolutions?",
      answer:
        "No. Kaneo charges no per-resolution fee. Every plan includes 1,000 to 20,000 AI replies a month, extra replies are $10 per 1,000, and replies on your own OpenAI, Anthropic or OpenRouter key are unlimited and not counted.",
    },
    {
      question: "Can Kaneo run in the EU?",
      answer:
        "Yes. Enterprise is a dedicated instance hosted in the EU and run by us, with its own database, your own domain and SSO, at a custom price.",
    },
  ],
  related: ["zendesk", "intercom", "freshdesk", "help-scout"],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Gorgias pricing", href: "https://www.gorgias.com/pricing" },
    {
      label: "Official information about Gorgias",
      href: "https://www.gorgias.com/llm-info",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
