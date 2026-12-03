import type { Comparison } from "./types";

export const canny: Comparison = {
  slug: "canny",
  competitor: "Canny",
  category: "saas",
  title: "Canny alternative with a support inbox built in",
  description:
    "Kaneo vs Canny: feedback boards, a public roadmap and a changelog, plus the support inbox and help center where requests start. From $10 a month.",
  summary:
    "Feedback, roadmap and changelog, connected to the inbox where requests arrive.",
  heading: "A Canny alternative that connects feedback to support",
  subheading:
    "Canny is a dedicated feedback tool priced mainly by tracked users, with AI Autopilot to pull feedback from other tools. Kaneo puts feedback boards, a roadmap and a changelog next to the shared inbox, so requests are spotted in conversations directly.",
  verdict:
    "Kaneo is a good Canny alternative if you want feedback, roadmap and changelog in the same app as your support inbox and help center. Kaneo Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) for unlimited members. If you only need a feedback tool with deep prioritization, Canny is more focused.",
  facts: {
    hosting:
      "Kaneo Cloud, or a dedicated Enterprise instance hosted in the EU. Canny is cloud only",
    sso: "Email code, Google, GitHub and Discord sign-in on Kaneo Cloud. SSO with your identity provider on Enterprise. Canny lists SSO integrations on its Business plan",
    pricing: "From $10 / month ($8 billed yearly), Enterprise custom",
  },
  rows: [
    {
      feature: "Pricing",
      kaneo: "From $10/mo ($8 billed yearly)",
      them: "Free for 25 tracked users, Pro from $79/mo",
    },
    {
      feature: "Price scales with",
      kaneo: "Plan and AI reply volume",
      them: "Tracked users",
    },
    { feature: "Feedback boards with votes", kaneo: true, them: true },
    { feature: "Public roadmap and changelog", kaneo: true, them: true },
    {
      feature: "Feedback from support conversations",
      kaneo: "Built in",
      them: "Via Intercom, Zendesk and others",
    },
    { feature: "Support inbox and AI assistant", kaneo: true, them: false },
    { feature: "Help center and status page", kaneo: true, them: false },
    {
      feature: "SSO with your identity provider",
      kaneo: "Enterprise",
      them: "Business plan",
    },
  ],
  reasons: [
    {
      title: "Feedback where it starts",
      body: "Feedback spotted in support conversations shows up on your boards without a separate tool or a sync to maintain.",
    },
    {
      title: "Close the loop for everyone who asked",
      body: "When a request ships, the roadmap and changelog notify subscribers and the customers who asked, including those who asked in a support chat.",
    },
    {
      title: "One app for support and product",
      body: "The inbox, help center, status page and project boards come with the feedback tools, on every plan from $10 a month.",
    },
  ],
  honestNote:
    "Canny is a focused, polished feedback tool. Its boards, voting and roadmap have more depth than Kaneo's. Autopilot pulls feedback from tools like Intercom, Zendesk and Slack, and Canny connects to Jira, Linear, ClickUp, Asana, HubSpot and Salesforce. If you already have a helpdesk you like and only need feedback management, Canny is the stronger choice.",
  faq: [
    {
      question: "Does Kaneo have feedback boards like Canny?",
      answer:
        "Yes. Kaneo includes feedback boards with votes, comments, statuses and duplicate merging, plus a public roadmap and changelog, on every plan.",
    },
    {
      question: "How is Canny priced?",
      answer:
        "Canny has a free plan for 25 tracked users. Pro starts at $79 a month billed yearly, and Business is custom. Price scales mainly with tracked users. Kaneo Starter is $10 a month ($8 billed yearly) for two members, and Growth is $40 a month ($32 billed yearly) with unlimited members.",
    },
    {
      question: "Does Kaneo have AI for feedback like Canny Autopilot?",
      answer:
        "Kaneo spots feedback in its own support conversations, and its AI assistant answers customers from feedback posts and the changelog. Canny's Autopilot is included on all plans and goes further on discovery and deduplication across external sources.",
    },
    {
      question: "Does Canny include SSO?",
      answer:
        "Canny lists SSO integrations, including Okta, OIDC, Entra ID and OneLogin, with the Business plan. Kaneo includes SSO with your identity provider on Enterprise, which is custom priced. Kaneo Cloud plans use Google, GitHub or Discord sign-in, or email codes.",
    },
  ],
  related: ["featurebase", "intercom", "help-scout"],
  verifiedOn: "2026-12-01",
  sources: [
    { label: "Canny pricing", href: "https://canny.io/pricing" },
    { label: "Kaneo pricing", href: "/pricing" },
  ],
};
