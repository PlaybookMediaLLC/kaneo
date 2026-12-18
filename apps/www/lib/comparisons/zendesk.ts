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
    "Kaneo is a good Zendesk alternative for small and mid-size teams that want omnichannel support (chat, email, Voice AI, WhatsApp, social DMs, and SMS), tickets, a help center, and grounded AI in one app. Tickets, triage, Help Center authoring, the AI assistant, status page incident management, and feedback boards are on every plan, from $10 a month ($8 billed yearly), with visual DAG workflows, macros, SLA policies, Live QA Monitors, and Staged Releases in the Admin UI and REST API. Zendesk is the better pick if you need traditional multi-level IVR call-center phone trees, a SOC 2 Type II report today, or a massive legacy app ecosystem.",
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
      feature: "Voice AI, WhatsApp & social DMs",
      kaneo: "Twilio/SIP/WebRTC Voice, WhatsApp, IG, Messenger, Discord & SMS",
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
    "Zendesk is the deeper legacy enterprise call-center helpdesk. It has multi-level IVR phone trees, workforce management add-ons, skills-based contact-center routing, a massive app marketplace, and an existing SOC 2 report. Kaneo ships grounded Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, and visual DAG workflows, macros, and SLA policies in both the Admin UI and REST API — without per-seat or per-resolution taxes. Large contact centers with complex IVR queues or strict SOC 2 procurement requirements today should stay on Zendesk.",
  faq: [
    {
      question: "Is there a simpler alternative to Zendesk?",
      answer:
        "Kaneo is one. It has a shared inbox, tickets, a help center, an AI assistant, a status page and feedback boards on every plan, with AI replies included.",
    },
    {
      question: "How do Zendesk automated resolutions compare to Kaneo's AI?",
      answer:
        "Zendesk includes 5 automated resolutions per agent a month on Team plans and 10 on Suite Professional, then charges $1.50 each committed or $2.00 pay-as-you-go. Kaneo charges nothing per resolution. Plans include 1,000 to 20,000 AI replies a month, extra replies are $10 per 1,000, and replies on your own OpenAI, Anthropic or OpenRouter key are unlimited.",
    },
    {
      question: "Does Kaneo do voice and social support?",
      answer:
        "Yes. Kaneo ships grounded Voice AI over Twilio, SIP, and WebRTC (with call transcripts in the shared inbox and 1-click human handoff) plus WhatsApp, Instagram DM, Facebook Messenger, Discord, and Twilio SMS alongside the website widget, email, customer portal, GitHub issues, and Slack agent.",
    },
    {
      question: "Is Kaneo cheaper than Zendesk?",
      answer:
        "Yes, at list prices, for any team size. Kaneo Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) with unlimited members. Zendesk Suite Team is $55 per agent a month billed annually, or $69 monthly, before extra automated resolutions. A 5-person team pays $275 a month on Suite Team billed annually, against $32 on Growth billed yearly.",
    },
  ],
  related: ["freshdesk", "intercom", "help-scout", "front"],
  verifiedOn: "2026-12-14",
  sources: [
    { label: "Zendesk pricing", href: "https://www.zendesk.com/pricing/" },
    {
      label: "Zendesk SAML single sign-on",
      href: "https://support.zendesk.com/hc/en-us/articles/4408887505690-Enabling-SAML-single-sign-on",
    },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
