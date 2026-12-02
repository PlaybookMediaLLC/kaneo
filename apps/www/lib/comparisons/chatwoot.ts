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
    "Chatwoot is an open-source inbox with many messaging channels. Kaneo is a hosted product with fewer channels, and adds feedback boards, a public roadmap, a changelog, a status page and project boards.",
  verdict:
    "Kaneo is a good Chatwoot alternative if your support runs on chat and email and you also want feedback, roadmap, changelog and status in the same app. The AI assistant is on every Kaneo plan with 1,000 to 20,000 replies a month included, and SSO with your identity provider comes with Enterprise. Chatwoot puts SSO and audit logs in its $99 per agent Enterprise Edition. If you need WhatsApp, Instagram, Telegram or voice, or want to run it on your own servers, Chatwoot is the better choice.",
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
      feature: "Messaging channels",
      kaneo: "Widget, email, portal, GitHub, Slack",
      them: "Adds WhatsApp, Instagram, Telegram, SMS",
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
      body: "Captain is not in Chatwoot's Community Edition, and cloud plans meter it in credits. Kaneo charges no per-resolution fee. Every plan includes 1,000 to 20,000 AI replies a month, and replies on your own OpenAI or Anthropic key are unlimited and not counted.",
    },
    {
      title: "The loop after the conversation",
      body: "Requests from conversations land on feedback boards. The roadmap and changelog notify the customers who asked, and the status page keeps incident questions out of the inbox.",
    },
  ],
  honestNote:
    "Chatwoot's Community Edition is open source under the MIT license, and you can self-host it. Kaneo is not open source and cannot be self-hosted. It runs on Kaneo Cloud or as a dedicated Enterprise instance that we operate. If you need either, pick Chatwoot. Chatwoot also has more channels: WhatsApp, Facebook, Instagram, Twitter, Telegram, Line and SMS, with voice on paid plans, and a larger community of contributors and self-hosters.",
  faq: [
    {
      question: "Is Kaneo open source like Chatwoot?",
      answer:
        "No. Chatwoot's Community Edition is MIT licensed and can be self-hosted, and Chatwoot also sells a self-hosted Premium Support plan at $19 per agent a month and an Enterprise Edition at $99, which adds SSO, SLA policies and audit logs. Kaneo is a hosted product. It runs on Kaneo Cloud or as a dedicated Enterprise instance in the EU.",
    },
    {
      question: "Which is better for WhatsApp and social channels?",
      answer:
        "Chatwoot. Its README lists WhatsApp, Facebook, Instagram, Twitter, Telegram, Line and SMS. Kaneo does not support those channels. It covers the website widget, email, a customer portal, GitHub issues and a Slack agent.",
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
  verifiedOn: "2026-12-01",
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
