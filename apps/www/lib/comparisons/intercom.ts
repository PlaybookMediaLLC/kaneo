import type { Comparison } from "./types";

export const intercom: Comparison = {
  slug: "intercom",
  competitor: "Intercom",
  category: "saas",
  title: "Intercom alternative with feedback and a changelog built in",
  description:
    "Kaneo is an Intercom alternative with an inbox, AI assistant, help center, status page and feedback boards. AI replies included. From $10 a month.",
  summary:
    "Inbox, AI assistant, help center and feedback boards, with no per-outcome AI fee.",
  heading: "An Intercom alternative without the per-outcome AI fee",
  subheading:
    "Intercom bundles a messenger, inbox, help center and the Fin AI agent, priced per seat plus a fee for each Fin outcome. Kaneo covers the same core loop at a flat monthly price with AI replies included, adds feedback boards, a roadmap and a changelog, and charges no per-resolution fee.",
  verdict:
    "Kaneo is a good Intercom alternative for teams that support customers over chat and email and want feedback and product updates in the same tool. The shared inbox, messenger widget, AI assistant, help center, status page, feedback boards and changelog are on every plan, from $10 a month ($8 billed yearly). Intercom has more channels and a deeper automation builder, and it charges per seat plus $0.99 per Fin outcome.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Intercom is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Intercom lists SSO on its Expert plan",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Seat pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$29 to $132/seat/mo, annual",
    },
    {
      feature: "AI agent pricing",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "$0.99 per Fin outcome",
    },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Expert plan",
    },
    { feature: "Help center", kaneo: true, them: true },
    {
      feature: "WhatsApp, SMS and phone",
      kaneo: false,
      them: "Billed by usage",
    },
    { feature: "Feedback boards and public roadmap", kaneo: true, them: false },
    { feature: "Status page", kaneo: true, them: false },
  ],
  reasons: [
    {
      title: "AI replies included",
      body: "Fin costs $0.99 per outcome on top of seats. Kaneo charges no per-resolution fee. Every plan includes AI replies, from 1,000 to 20,000 a month, with extra replies at $10 per 1,000. Replies on your own OpenAI or Anthropic key are unlimited and not counted.",
    },
    {
      title: "Feedback and status in the same app",
      body: "The help center, status page, feedback boards, roadmap and changelog ship with the inbox. When a request ships, the changelog notifies the customers who asked.",
    },
    {
      title: "A flat price, not per seat",
      body: "Intercom seats run $29 to $132 a month billed annually, plus usage fees for Fin and some channels. Kaneo Growth is $40 a month ($32 billed yearly) for unlimited members with 5,000 AI replies, so a 5-person team pays $32 a month instead of $145 on Intercom's $29 seat. Starter covers two members for $10 a month ($8 billed yearly).",
    },
  ],
  honestNote:
    "Intercom is the more complete product. It handles WhatsApp, SMS and phone, has a mature visual workflow builder, and has a large app marketplace. In Kaneo, macros, SLA policies and automation workflows are configured through the REST API, not a visual builder. If your support spans many channels and complex routing, Intercom is the stronger fit.",
  faq: [
    {
      question: "What does Kaneo include that Intercom does not?",
      answer:
        "Feedback boards with votes, a public roadmap, a changelog that notifies the customers who asked, a status page and project boards. They come with the inbox, messenger widget, AI assistant and help center on every plan.",
    },
    {
      question: "How does AI pricing compare?",
      answer:
        "Intercom charges $0.99 per Fin outcome on every plan, on top of seats. Kaneo charges nothing per resolution. Plans include 1,000 AI replies a month on Starter, 5,000 on Growth and 20,000 on Business, with extra replies at $10 per 1,000. Replies on your own OpenAI or Anthropic key are unlimited and not counted.",
    },
    {
      question: "Does Kaneo support WhatsApp or SMS like Intercom?",
      answer:
        "No. Kaneo handles the website widget, email with your own sending domain, a customer portal, GitHub issues and a Slack agent. WhatsApp, SMS, phone and social channels are not available. Intercom supports WhatsApp, SMS and phone, billed by usage.",
    },
    {
      question: "How much does Kaneo cost compared to Intercom?",
      answer:
        "Kaneo Starter is $10 a month ($8 billed yearly) for two members, Growth is $40 a month ($32 billed yearly) with unlimited members, and Business is $120 a month ($96 billed yearly). Enterprise, a dedicated instance with its own database, your own domain and SSO, is custom priced. Intercom seats run from $29 to $132 per seat a month billed annually, with Essential discounted to $19 for new customers when we checked, plus usage fees for Fin and some channels. A 5-person team pays $32 a month on Growth billed yearly, against $145 on Intercom's $29 seat before Fin.",
    },
  ],
  related: ["zendesk", "chatwoot", "crisp", "front"],
  verifiedOn: "2026-12-01",
  sources: [
    { label: "Intercom pricing", href: "https://www.intercom.com/pricing" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
