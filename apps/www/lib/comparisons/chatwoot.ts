import type { Comparison } from "./types";

export const chatwoot: Comparison = {
  slug: "chatwoot",
  competitor: "Chatwoot",
  category: "open-source",
  title: "Chatwoot alternative with feedback and status built in",
  description:
    "Kaneo vs Chatwoot: Kaneo adds feedback boards, a roadmap, changelog and status page to the inbox, with AI replies included. From $10 a month.",
  summary:
    "Kaneo adds feedback, roadmap and a status page to the inbox, hosted for you.",
  heading: "A Chatwoot alternative that reaches past the inbox",
  subheading:
    "Chatwoot is an open-source inbox with many messaging channels. Kaneo is a hosted omnichannel product covering chat, email, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, and SMS — and adds feedback boards, a public roadmap, a changelog, a status page and project boards.",
  verdict:
    "Kaneo is a good Chatwoot alternative if you want a managed omnichannel inbox (web chat, email, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, SMS) plus feedback, roadmap, changelog, status page, Live QA Monitors, and Staged Releases in one app. The AI assistant is on every Kaneo plan with 1,000 to 20,000 replies a month included, and SSO with your identity provider comes with Enterprise. Chatwoot puts SSO and audit logs in its $99 per agent Enterprise Edition. If you want an MIT-licensed open-source codebase to self-host on your own servers, or need Telegram and Line channels, Chatwoot is the better choice.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Chatwoot offers a cloud service and a self-hosted edition",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Chatwoot Enterprise only, cloud or self-hosted",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    { feature: "Open source", kaneo: false, them: "MIT (Community Edition)" },
    { feature: "Self-hosted option", kaneo: false, them: true },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Enterprise ($99/agent/mo)",
    },
    {
      feature: "AI on cloud",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "Credits per plan, $20 per 1,000 extra",
    },
    {
      feature: "Messaging & voice channels",
      kaneo:
        "Widget, email, portal, GitHub, Slack, Voice AI, WhatsApp, IG, Messenger, Discord & SMS",
      them: "Widget, email, WhatsApp, IG, Messenger, Telegram, Line, SMS & voice",
    },
    {
      feature: "Feedback boards, roadmap, changelog",
      kaneo: true,
      them: false,
    },
    { feature: "Status page", kaneo: true, them: false },
    {
      feature: "Cloud pricing",
      kaneo: "From $10/mo ($8 billed yearly)",
      them: "Free tier, then $19 to $99/agent/mo",
    },
  ],
  reasons: [
    {
      title: "Hosted for you",
      body: "We run Kaneo Cloud and every Enterprise instance, so there is no server, database or upgrade for you to maintain. Chatwoot's Community Edition leaves out roles and permissions, SSO, SLA policies and audit logs, which need a paid edition.",
    },
    {
      title: "AI replies included",
      body: "Captain is not in Chatwoot's Community Edition, and cloud plans meter it in credits. Kaneo charges no per-resolution fee. Every plan includes 1,000 to 20,000 AI replies a month, and replies on your own OpenAI, Anthropic or OpenRouter key are unlimited and not counted.",
    },
    {
      title: "The loop after the conversation",
      body: "Requests from conversations land on feedback boards. The roadmap and changelog notify the customers who asked, and the status page keeps incident questions out of the inbox.",
    },
  ],
  honestNote:
    "Chatwoot's Community Edition is open source under the MIT license, and you can self-host it. Kaneo is not open source and cannot be self-hosted; it runs on Kaneo Cloud or as a dedicated Enterprise instance that we operate. Chatwoot also supports Telegram, Line, and X alongside its large self-hosting contributor community. Kaneo covers Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, and SMS, plus eval-gated AI, Live QA Monitors, Staged Releases, visual DAG workflows, feedback boards, roadmap, changelog, and status page. If self-hosting or MIT open source is a hard requirement, pick Chatwoot.",
  faq: [
    {
      question: "Is Kaneo open source like Chatwoot?",
      answer:
        "No. Chatwoot's Community Edition is MIT licensed and can be self-hosted, and Chatwoot also sells a self-hosted Premium Support plan at $19 per agent a month and an Enterprise Edition at $99, which adds SSO, SLA policies and audit logs. Kaneo is a hosted product. It runs on Kaneo Cloud or as a dedicated Enterprise instance in the EU.",
    },
    {
      question: "Which is better for WhatsApp, Voice AI, and social channels?",
      answer:
        "Both support WhatsApp, Instagram DM, Facebook Messenger, SMS, and voice. Kaneo pairs Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Messenger, Discord, and Twilio SMS with deterministic eval gates, Live QA Monitors, Staged Releases, and a unified product-feedback loop. Chatwoot additionally supports Telegram, Line, and X.",
    },
    {
      question: "Does Chatwoot have a help center?",
      answer:
        "Yes. Chatwoot has a help center portal, included on cloud plans from Startups up. Kaneo includes a help center with collections and a page per locale on every plan, on your own domain from Growth, and the assistant answers from it.",
    },
    {
      question: "How do Kaneo and Chatwoot compare on price?",
      answer:
        "Chatwoot's cloud has a free tier, then $19 to $99 per agent a month. Its self-hosted Community Edition is $0, but Captain AI, roles and permissions, and SSO need a paid plan. Kaneo Starter is $10 a month ($8 billed yearly) for two members, Growth is $40 a month ($32 billed yearly) with unlimited members, and Enterprise, a dedicated instance, is custom priced. Starter, Growth and Business have a 14-day free trial with no credit card.",
    },
  ],
  related: ["intercom", "crisp", "zendesk", "help-scout"],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Chatwoot pricing", href: "https://www.chatwoot.com/pricing" },
    {
      label: "Chatwoot self-hosted plans",
      href: "https://www.chatwoot.com/pricing/self-hosted-plans/",
    },
    {
      label: "Chatwoot on GitHub",
      href: "https://github.com/chatwoot/chatwoot",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
