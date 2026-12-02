import type { Comparison } from "./types";

export const front: Comparison = {
  slug: "front",
  competitor: "Front",
  category: "saas",
  title: "Front alternative with AI and a help center included",
  description:
    "A Front alternative for support: shared inbox, AI assistant, help center and customer portal, with a status page and AI replies included. From $10.",
  summary:
    "A support inbox with AI replies and self-service included in the plan.",
  heading: "The Front alternative built for customer support",
  subheading:
    "Front turns email and messaging into a shared inbox, with Copilot and Autopilot as paid AI add-ons. Kaneo is a shared inbox built for support, with a help center, AI assistant, status page and feedback boards in the base product.",
  verdict:
    "Kaneo is a good Front alternative for support teams that want a shared inbox plus self-service, with AI replies included in the plan. The AI assistant, help center and status page are on every Kaneo plan, from $10 a month ($8 billed yearly). Front is better for teams that also run sales and operations out of email, or need SMS, WhatsApp and social channels.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Front is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Front includes SSO from Professional",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Seat pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$25 to $105/seat/mo, annual",
    },
    {
      feature: "AI copilot",
      kaneo: "Included from Growth",
      them: "$20/seat/mo add-on below Enterprise",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "From $0.39 per conversation",
    },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Professional and up",
    },
    {
      feature: "Channels on entry plan",
      kaneo: "Widget, email, portal, GitHub",
      them: "One channel type",
    },
    {
      feature: "Knowledge base",
      kaneo: "Every plan",
      them: "Basic on Starter",
    },
    { feature: "Status page", kaneo: true, them: false },
    { feature: "WhatsApp", kaneo: false, them: "Paid add-on" },
  ],
  reasons: [
    {
      title: "AI replies in the plan",
      body: "Front sells Copilot at $20 per seat below Enterprise and Autopilot per conversation. Every Kaneo plan includes AI replies, from 1,000 to 20,000 a month. Copilot drafts and summaries come with Growth, $40 a month ($32 billed yearly) for unlimited members. Five people on Front Starter at $25 a seat billed annually, plus the $20 Copilot add-on, pay $225 a month.",
    },
    {
      title: "Self-service built in",
      body: "A help center with collections and a page per locale, a customer portal for conversations and tickets, and a status page for incidents. The assistant answers from all of them.",
    },
    {
      title: "GDPR tools and an EU option",
      body: "GDPR export and erasure are on every plan, and Business adds retention policies. If you need a dedicated instance, Enterprise runs in the EU with its own database, your own domain and SSO with your identity provider.",
    },
  ],
  honestNote:
    "Front is the better shared inbox for teams that work across email, SMS and social, and for sales or operations teams who live in email. It has a mature rules engine, a large integration library and an Autopilot agent priced per conversation. Kaneo has no SMS, WhatsApp or social channels, and its macros, SLA policies and automations are configured through the REST API.",
  faq: [
    {
      question: "Is Kaneo a shared inbox like Front?",
      answer:
        "Yes, for support. Kaneo has mine, unassigned, open, queue and all views, assignment, teams, tags, private notes, collision warnings, merge and scheduled send. It is built for customer support rather than general team email.",
    },
    {
      question: "How much does Front's AI cost?",
      answer:
        "Copilot is a $20 per seat a month add-on on Starter and Professional and is included in Enterprise. Autopilot starts at $0.39 per conversation. Kaneo includes 1,000 to 20,000 AI replies a month by plan, extra replies are $10 per 1,000, and replies on your own OpenAI or Anthropic key are unlimited.",
    },
    {
      question: "Does Front support WhatsApp and SMS?",
      answer:
        "SMS is part of Front's omnichannel plans, and native WhatsApp is a paid add-on on Professional and Enterprise, billed at Meta's cost plus a 20% fee. Kaneo supports neither.",
    },
    {
      question: "Can I try Kaneo before switching?",
      answer:
        "Yes. Starter, Growth and Business have a 14-day free trial with no credit card. Then Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) for unlimited members.",
    },
  ],
  related: ["help-scout", "zendesk", "intercom", "freshdesk"],
  verifiedOn: "2026-12-01",
  sources: [
    { label: "Front pricing", href: "https://front.com/pricing" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
