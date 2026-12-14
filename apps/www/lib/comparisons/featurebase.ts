import type { Comparison } from "./types";

export const featurebase: Comparison = {
  slug: "featurebase",
  competitor: "Featurebase",
  category: "saas",
  title: "Featurebase alternative with a status page: Kaneo vs Featurebase",
  description:
    "Kaneo vs Featurebase: both pair feedback boards and a changelog with a support inbox. Kaneo adds a status page and project boards, with no AI resolution fee.",
  summary:
    "Feedback, changelog and inbox like Featurebase, plus a status page and project boards.",
  heading: "A Featurebase alternative with a status page and project boards",
  subheading:
    "Featurebase combines feedback boards, a changelog, a help center, a support inbox and the Fibi AI agent, priced per seat. Kaneo covers similar ground, adds a status page and project boards, and charges no per-resolution AI fee.",
  verdict:
    "Kaneo is a good Featurebase alternative for teams that want the same feedback-plus-support setup with a status page and project boards included. Kaneo Growth is $32 a month billed yearly for unlimited members, against $29 to $99 per seat a month on Featurebase's paid plans billed yearly, so five people pay $32 on Kaneo instead of at least $145. Featurebase has a free plan and more depth in feedback and surveys.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Featurebase is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Featurebase admin SAML/OIDC SSO is Enterprise only",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Seat pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$29 to $99/seat/mo, annual",
    },
    {
      feature: "Free option",
      kaneo: "14-day trial, no card",
      them: "Free plan, 1 seat",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "$0.49 per resolution",
    },
    {
      feature: "Admin SSO",
      kaneo: "Enterprise",
      them: "Enterprise, 5-seat minimum",
    },
    {
      feature: "Feedback boards and roadmaps",
      kaneo: true,
      them: "Limited by plan",
    },
    { feature: "Status page", kaneo: true, them: false },
    { feature: "Project boards and timelines", kaneo: true, them: false },
    {
      feature: "Voice AI, WhatsApp & social DMs",
      kaneo: "Included (Voice AI, WhatsApp, IG, Messenger, Discord & SMS)",
      them: "WhatsApp listed as coming soon",
    },
  ],
  reasons: [
    {
      title: "No per-resolution AI fee",
      body: "Fibi costs $0.49 per resolution on top of seats. Kaneo charges no per-resolution fee. Every plan includes 1,000 to 20,000 AI replies a month, and replies on your own OpenAI, Anthropic or OpenRouter key are unlimited and not counted.",
    },
    {
      title: "Status page and projects included",
      body: "Components, incidents, maintenance and subscribers on a status page, plus boards, lists, timelines and time tracking for the work behind the roadmap.",
    },
    {
      title: "Full feedback tools on every plan",
      body: "Featurebase limits boards and roadmaps by plan, and its free plan has one of each. Every Kaneo plan has feedback boards, a public roadmap and a changelog that notifies the customers who asked.",
    },
  ],
  honestNote:
    "Featurebase is the more polished feedback product. It has embeddable in-app feedback widgets, multi-step surveys, AI feedback tagging, a prioritization module and a free plan. Its support side also adds Slack and Telegram as chat channels on Professional. If feedback depth matters most to you, Featurebase is the better pick.",
  faq: [
    {
      question: "How do Featurebase and Kaneo compare on price?",
      answer:
        "Featurebase is $29, $59 or $99 per seat a month billed yearly, or $37, $75 and $129 billed monthly, plus $0.49 per Fibi resolution. Kaneo Starter is $10 a month ($8 billed yearly) for two members and Growth is $40 a month ($32 billed yearly) for unlimited members, with AI replies included and no per-resolution fee.",
    },
    {
      question: "Does Kaneo offer a dedicated instance?",
      answer:
        "Yes. Enterprise is a dedicated instance with its own database, your own domain and SSO, hosted in the EU and run by us, at a custom price. Featurebase is cloud only.",
    },
    {
      question: "Does Featurebase have a free plan?",
      answer:
        "Yes, for one seat, with one board, one roadmap, a public changelog and a help center of up to 50 articles. Kaneo has no free plan, but Starter, Growth and Business have a 14-day free trial with no credit card.",
    },
    {
      question: "Do Kaneo or Featurebase support WhatsApp and Voice AI?",
      answer:
        "Kaneo ships WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS, and grounded Voice AI (Twilio, SIP, WebRTC) alongside web chat, 4 native mobile SDKs, two-way email, customer portal, GitHub issues, and Slack. Featurebase lists WhatsApp as coming soon on Professional and Enterprise.",
    },
  ],
  related: ["canny", "intercom", "crisp", "help-scout"],
  verifiedOn: "2026-12-14",
  sources: [
    {
      label: "Featurebase pricing",
      href: "https://www.featurebase.app/pricing",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
