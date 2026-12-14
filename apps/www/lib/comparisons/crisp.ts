import type { Comparison } from "./types";

export const crisp: Comparison = {
  slug: "crisp",
  competitor: "Crisp",
  category: "saas",
  title: "Crisp alternative with feedback boards and a roadmap",
  description:
    "Kaneo is a Crisp alternative with a chat widget, shared inbox, AI assistant, help center, status page and feedback boards. AI replies included, from $10.",
  summary:
    "Chat widget, inbox and status page like Crisp, plus feedback boards and a roadmap.",
  heading: "A Crisp alternative with AI replies included",
  subheading:
    "Crisp sells workspace plans that bundle a set number of seats and AI credits, from a free plan up to $295 a month. Kaneo also sells flat plans, from $10 a month, with 1,000 to 20,000 AI replies included and no seat fees from Growth up.",
  verdict:
    "Kaneo is a good Crisp alternative for teams that want a chat widget, omnichannel inbox (email, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, SMS), visual DAG workflows, and feedback boards, a roadmap, and a changelog included. Kaneo Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) for unlimited members. Crisp is the better choice if you want a free tier for two seats, a built-in marketing CRM, or niche messaging channels like Line and Viber.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Crisp is hosted by Crisp",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Not listed on Crisp's pricing page",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Pricing model",
      kaneo: "Per plan, from $10/mo",
      them: "Per workspace, $45 to $295/mo",
    },
    {
      feature: "AI pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "$5 to $75 in credits per plan",
    },
    {
      feature: "Help center",
      kaneo: "Every plan",
      them: "Essentials and Plus",
    },
    {
      feature: "WhatsApp, Instagram, Messenger, SMS & Voice AI",
      kaneo: "Included (plus Discord & Twilio/SIP/WebRTC Voice)",
      them: true,
    },
    { feature: "Status page", kaneo: true, them: true },
    { feature: "Feedback boards and roadmap", kaneo: true, them: false },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Not listed",
    },
  ],
  reasons: [
    {
      title: "AI replies included",
      body: "Crisp includes $5 to $75 in AI credits depending on the plan, and none on the free plan. Kaneo includes 1,000 to 20,000 AI replies a month by plan, with extra replies at $10 per 1,000. Replies on your own OpenAI, Anthropic or OpenRouter key are unlimited and not counted.",
    },
    {
      title: "No seat fees from Growth up",
      body: "Crisp plans include a fixed number of seats, with extra seats at $10 a month each. Kaneo Starter includes two members, with extra members at $4 a month, and Growth has unlimited members for $40 a month ($32 billed yearly).",
    },
    {
      title: "Product feedback included",
      body: "Feedback boards with votes, a public roadmap, and a changelog that tells subscribers and the customers who asked when you ship.",
    },
  ],
  honestNote:
    "Crisp offers a free plan for two seats, a built-in marketing CRM and email drip campaigns, plus niche regional messaging integrations like Telegram, Viber, Line, and X. Kaneo ships Web Chat + 4 native mobile SDKs, Email, Portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, Slack, GitHub, and visual DAG workflows, macros, and SLA policies in the Admin UI and REST API — along with eval gates, Live QA Monitors, Staged Releases, feedback boards, and a roadmap. If you need a free 2-seat tier or Line/Viber/CRM campaigns, Crisp is the better fit.",
  faq: [
    {
      question: "Is Kaneo cheaper than Crisp?",
      answer:
        "Usually, unless Crisp's free plan for two seats is enough for you. Crisp's paid plans are priced per workspace, from $45 to $295 a month with a set number of seats and extra seats at $10 a month each. Kaneo Starter is $10 a month ($8 billed yearly) for two members, Growth is $40 a month ($32 billed yearly) with unlimited members, and Business is $120 a month ($96 billed yearly). Growth costs less than Crisp's cheapest paid plan.",
    },
    {
      question: "How do Crisp and Kaneo price AI?",
      answer:
        "Crisp includes AI credits with paid plans: $5 on Mini, $25 on Essentials and $75 on Plus, with none on the free plan. Kaneo includes 1,000 AI replies a month on Starter, 5,000 on Growth and 20,000 on Business, with extra replies at $10 per 1,000. Replies on your own OpenAI, Anthropic or OpenRouter key are unlimited and not counted.",
    },
    {
      question: "Does Kaneo have a free plan like Crisp?",
      answer:
        "No. Kaneo has a 14-day free trial with no credit card, then Starter is $10 a month ($8 billed yearly) for two members. Crisp's free plan has 2 seats and no AI credits.",
    },
    {
      question: "Does Kaneo support WhatsApp, Instagram, and SMS like Crisp?",
      answer:
        "Yes. Kaneo supports WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS, and Voice AI (Twilio, SIP, WebRTC) alongside the embeddable website widget (10+ web frameworks and 4 native mobile SDKs), two-way DKIM email, customer portal, GitHub issues, and Slack Q&A.",
    },
  ],
  related: ["intercom", "chatwoot", "help-scout", "front"],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Crisp pricing", href: "https://crisp.chat/en/pricing/" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
