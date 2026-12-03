import type { Comparison } from "./types";

export const zendesk: Comparison = {
  slug: "zendesk",
  competitor: "Zendesk",
  category: "saas",
  title: "Simpler Zendesk alternative: Kaneo vs Zendesk",
  description:
    "Kaneo is a simpler Zendesk alternative: inbox, tickets, AI assistant, help center and status page on every plan, AI replies included. From $10 a month.",
  summary:
    "Tickets, help center and AI on every plan, with no per-resolution fee.",
  heading: "A lighter alternative to Zendesk",
  subheading:
    "Zendesk is a deep ticketing platform sold in Support and Suite tiers, with automated resolutions billed on top. Kaneo puts the inbox, tickets, AI assistant and help center in one app on every plan, with AI replies included.",
  verdict:
    "Kaneo is a good Zendesk alternative for small and mid-size teams that handle email and chat and want tickets, a help center and AI in one app. Tickets, triage, the help center, AI assistant, status page and feedback boards are on every plan, from $10 a month ($8 billed yearly). Zendesk is the better pick if you need voice, social messaging and a large app ecosystem.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Zendesk is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Zendesk offers SAML SSO on Team plans and up",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Agent pricing",
      kaneo: "No seat fees from Growth ($40/mo)",
      them: "$19 to $115/agent/mo, annual",
    },
    {
      feature: "Feature tiers",
      kaneo: "Four plans, help center on all",
      them: "Support and Suite tiers",
    },
    {
      feature: "AI resolutions",
      kaneo: "1,000 to 20,000 replies included, $10 per 1,000 extra",
      them: "5 to 10 per agent, then $1.50 to $2 each",
    },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Team plans and up",
    },
    { feature: "Help center", kaneo: "Every plan", them: "Suite plans" },
    {
      feature: "Voice, WhatsApp and social",
      kaneo: false,
      them: "Suite plans",
    },
    { feature: "Public roadmap and changelog", kaneo: true, them: false },
    { feature: "Status page", kaneo: true, them: false },
  ],
  reasons: [
    {
      title: "Help center and AI on every plan",
      body: "Zendesk spreads features across Support Team, Suite Team, Suite Professional and Enterprise, and the help center, messaging and voice start at Suite. Every Kaneo plan has the inbox, tickets, help center, AI assistant and status page. Growth adds copilot and integrations, Business adds macros, SLA policies and automation, and Enterprise adds a dedicated database, your own domain and SSO with your identity provider.",
    },
    {
      title: "AI replies included",
      body: "Zendesk includes 5 to 10 automated resolutions per agent a month, then charges $1.50 to $2.00 each. Kaneo includes 1,000 to 20,000 AI replies a month by plan, with no per-resolution fee and extra replies at $10 per 1,000. The assistant hands off to your team when it cannot answer.",
    },
    {
      title: "Support and product work together",
      body: "Feedback spotted in conversations goes to feedback boards. The roadmap and changelog notify the customers who asked, and project boards with GitHub and GitLab integration sit in the same app.",
    },
  ],
  honestNote:
    "Zendesk is the deeper helpdesk. It has voice with IVR phone trees, WhatsApp and social channels, skills-based routing, a large app marketplace, and triggers and automations you build in the admin UI. Kaneo's macros, SLA policies and automations are set up through the REST API, and Kaneo has no SOC 2 report. Large support teams with phone queues should stay on Zendesk.",
  faq: [
    {
      question: "Is there a simpler alternative to Zendesk?",
      answer:
        "Kaneo is one. It has a shared inbox, tickets, a help center, an AI assistant, a status page and feedback boards on every plan, with AI replies included.",
    },
    {
      question: "How do Zendesk automated resolutions compare to Kaneo's AI?",
      answer:
        "Zendesk includes 5 automated resolutions per agent a month on Team plans and 10 on Suite Professional, then charges $1.50 each committed or $2.00 pay-as-you-go. Kaneo charges nothing per resolution. Plans include 1,000 to 20,000 AI replies a month, extra replies are $10 per 1,000, and replies on your own OpenAI or Anthropic key are unlimited.",
    },
    {
      question: "Does Kaneo do phone support?",
      answer:
        "No. Kaneo has no voice, SMS, WhatsApp or social channels. It covers the website widget, email with your own sending domain, a customer portal, GitHub issues and a Slack agent. Zendesk Suite includes telephony and social messaging.",
    },
    {
      question: "Is Kaneo cheaper than Zendesk?",
      answer:
        "Yes, at list prices, for any team size. Kaneo Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) with unlimited members. Zendesk Suite Team is $55 per agent a month billed annually, or $69 monthly, before extra automated resolutions. A 5-person team pays $275 a month on Suite Team billed annually, against $32 on Growth billed yearly.",
    },
  ],
  related: ["freshdesk", "intercom", "help-scout", "front"],
  verifiedOn: "2026-12-01",
  sources: [
    { label: "Zendesk pricing", href: "https://www.zendesk.com/pricing/" },
    {
      label: "Zendesk SAML single sign-on",
      href: "https://support.zendesk.com/hc/en-us/articles/4408887505690-Enabling-SAML-single-sign-on",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
