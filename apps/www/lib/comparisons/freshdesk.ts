import type { Comparison } from "./types";

export const freshdesk: Comparison = {
  slug: "freshdesk",
  competitor: "Freshdesk",
  category: "saas",
  title: "Freshdesk alternative with AI replies included",
  description:
    "Kaneo is a Freshdesk alternative: tickets, inbox, AI assistant, help center and status page on every plan, with AI replies included. From $10 a month.",
  summary:
    "Tickets, help center and AI on every plan, with AI replies included.",
  heading: "A Freshdesk alternative with one edition and AI replies included",
  subheading:
    "Freshdesk splits into Freshdesk and Freshdesk Omni, each with Growth, Pro and Enterprise tiers, plus Freddy AI sessions and add-ons. Kaneo is one product with four plans, AI replies included and no seat fees from Growth up.",
  verdict:
    "Kaneo is a good Freshdesk alternative for teams that want tickets, omnichannel support (chat, email, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, SMS), a help center, and an AI assistant without choosing between editions and AI add-ons. Every Kaneo plan has tickets, Help Center authoring, the AI assistant, and status page incident management, from $10 a month ($8 billed yearly), with visual DAG workflows, macros, and SLA policies in the Admin UI and REST API. Freshdesk is the better fit if you need traditional IVR call-center queues or a large Freshworks marketplace.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Freshdesk is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Freshdesk supports SAML and OIDC, but its pricing page does not list SSO by plan",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Agent pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$19 to $89/agent/mo, annual",
    },
    {
      feature: "Omnichannel pricing",
      kaneo: "Same plan",
      them: "Omni: $29 to $119/agent/mo, annual",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "500 sessions, then $49 per 100",
    },
    {
      feature: "AI copilot",
      kaneo: "Included from Growth",
      them: "$29/agent/mo add-on",
    },
    { feature: "Help center", kaneo: true, them: true },
    {
      feature: "Voice AI, WhatsApp & social DMs",
      kaneo: "Twilio/SIP/WebRTC Voice, WhatsApp, IG, Messenger, Discord & SMS",
      them: "Omni tier + paid voice add-on",
    },
    {
      feature: "Feedback boards, roadmap, changelog",
      kaneo: true,
      them: false,
    },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Not listed by plan",
    },
  ],
  reasons: [
    {
      title: "No edition to pick",
      body: "Freshdesk has two products with three tiers each, and voice and Copilot cost extra. Kaneo is one product. Every plan has tickets, the help center, the AI assistant and the status page. Growth adds copilot and integrations, Business adds SLA policies and automation, and Enterprise adds a dedicated database, your own domain and SSO.",
    },
    {
      title: "AI replies every month",
      body: "Freddy AI Agent includes 500 sessions, then charges $49 per 100. Kaneo includes 1,000 to 20,000 AI replies every month by plan, with extra replies at $10 per 1,000, and from Growth it drafts replies and summaries for agents.",
    },
    {
      title: "From ticket to changelog",
      body: "Tickets with types, statuses and fields, plus feedback boards, a roadmap and a changelog that notifies the customers who asked.",
    },
  ],
  honestNote:
    "Freshdesk is the more established choice for large contact centers that rely on traditional IVR phone trees, field-service modules, or the broader Freshworks app marketplace. Kaneo ships Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, visual DAG workflows, macros, and SLA policies in both the Admin UI and REST API without splitting editions. If you run an enterprise call center built around Freshworks CRM and marketplace plugins, Freshdesk is the better choice.",
  faq: [
    {
      question: "Is Kaneo cheaper than Freshdesk?",
      answer:
        "Yes, at list prices, for any team size. Kaneo Starter is $10 a month ($8 billed yearly) for two members, with $4 per extra member, and Growth is $40 a month ($32 billed yearly) with unlimited members. Both include tickets, the help center and the AI assistant. Freshdesk runs $19 to $89 per agent a month billed annually, or $29 to $119 on Omni, before Copilot and extra AI sessions. One agent pays $19 on Freshdesk's lowest plan against $8 on Starter billed yearly, and five agents pay $95 there against $32 on Growth billed yearly.",
    },
    {
      question: "What is the difference between Freshdesk and Freshdesk Omni?",
      answer:
        "Freshdesk is the ticketing product, from $19 per agent a month billed annually. Freshdesk Omni adds chat and messaging channels such as WhatsApp, Facebook Messenger and Instagram, from $29 per agent a month billed annually, with voice as a paid add-on. Kaneo is one product that brings web chat, email, portal, GitHub, Slack, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, and SMS into the same unified inbox.",
    },
    {
      question: "How does Freddy AI pricing compare?",
      answer:
        "Freshdesk plans include the first 500 Freddy AI Agent sessions once per account, then $49 per 100 sessions. Freddy AI Copilot is $29 per agent a month on Pro and Enterprise. Kaneo includes 1,000 to 20,000 AI replies a month by plan, with extra replies at $10 per 1,000, unlimited BYOK replies (OpenAI, Anthropic, OpenRouter), and copilot drafts and summaries from Growth.",
    },
    {
      question: "Does Kaneo have SLA policies and workflows like Freshdesk?",
      answer:
        "Yes, on Business and Enterprise — managed in the Teammate Admin UI as well as the REST API, including visual DAG automation workflows, reusable macros, and office-hours SLA policies.",
    },
  ],
  related: ["zendesk", "help-scout", "front", "intercom"],
  verifiedOn: "2026-12-14",
  sources: [
    {
      label: "Freshdesk pricing",
      href: "https://www.freshworks.com/freshdesk/pricing/",
    },
    {
      label: "Freshdesk Omni pricing",
      href: "https://www.freshworks.com/freshdesk/omni/pricing/",
    },
    {
      label: "Freshdesk Omni",
      href: "https://www.freshworks.com/freshdesk/omni/",
    },
    {
      label: "Single sign-on in Freshdesk",
      href: "https://support.freshdesk.com/support/solutions/articles/50000001658-single-sign-on-in-freshdesk",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
