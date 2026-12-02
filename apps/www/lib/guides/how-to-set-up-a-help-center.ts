import type { Guide } from "./types";

export const howToSetUpAHelpCenter: Guide = {
  slug: "how-to-set-up-a-help-center",
  question: "How do I set up a help center?",
  title: "How to Set Up a Help Center Customers Use",
  description:
    "How to set up a help center: which articles to write first, how to group them, an article template, custom domain, languages, and what to measure.",
  summary:
    "Which articles to write first, how to structure collections, what a good article looks like, and how to keep the whole thing current.",
  answer:
    "Start from the questions your support team answers most, not from your product's menu. Write a first batch of short articles that each answer one question, group them into a handful of collections named after customer tasks, put the help center on a subdomain such as help.yourcompany.com, and link to it from your app and your replies. Then review it every month against searches that find nothing and articles readers mark as unhelpful.",
  sections: [
    {
      heading: "Decide what to write first",
      body: [
        "Export the last three months of support conversations and sort them by topic. Tags help if you have them. If not, read the subject lines. The questions that come up every week are your first articles.",
        "Most first lists look alike: getting started, inviting teammates, billing and invoices, changing a password or email, connecting the main integrations, and the three or four errors people hit most. Write those before anything else.",
        "Leave out internal process, roadmap promises, and anything you are not sure is true. A wrong article costs more than a missing one, because people act on it.",
      ],
    },
    {
      heading: "Group articles by what customers are trying to do",
      items: [
        {
          name: "Getting started",
          body: "Account setup, first steps, and the shortest path to the thing your product is for.",
        },
        {
          name: "Account and billing",
          body: "Plans, invoices, payment methods, seats, cancelling. People look here when they are already annoyed, so keep these blunt and exact.",
        },
        {
          name: "One collection per main task",
          body: "Name them in the customer's words, such as Sending invoices or Managing your team, not after internal module names.",
        },
        {
          name: "Integrations",
          body: "One article per integration, with what it syncs, how to connect it, and how to disconnect it.",
        },
        {
          name: "Troubleshooting",
          body: "One article per error or symptom, titled with the message people actually see, so search finds it.",
        },
        {
          name: "Policies",
          body: "Security, privacy, refunds, and data export. Short pages that link to the full legal text.",
        },
      ],
    },
    {
      heading: "What a good article looks like",
      body: [
        "Title it as the question or task: How do I export my data? beats Data export. Answer in the first two lines, then give numbered steps with one action each. Use screenshots only where the interface is ambiguous, because every screenshot is something to update when the design changes.",
        "End with what to do next: a related article, or how to contact support if the steps did not work. Show the date the article was last updated, so readers and your team can see when it might be stale.",
        "Keep one answer per article. A page that covers five questions is hard to search, hard to link from a reply, and hard for an AI assistant to quote correctly.",
      ],
    },
    {
      heading: "Domain, branding, and languages",
      body: [
        "Put the help center on a subdomain you own, such as help.yourcompany.com, with a CNAME record and TLS. Links in old emails and replies keep working if you ever change tools, and customers trust a URL that matches your product.",
        "Add a link back to your app and a clear way to contact support on every page. Hiding the contact option to cut volume backfires, because people who cannot find an answer still need one.",
        "If you serve more than one language, translate your most-viewed articles first and give each language its own page, so search engines and readers land on the right one. Have a fluent speaker review machine translations before they go live.",
      ],
    },
    {
      heading: "Connect it to support",
      body: [
        "Link articles in your replies. A saved reply that answers in two sentences and links the full article teaches customers where to look next time.",
        "When a question has no article, write it right after you answer it, while the answer is fresh. That is the cheapest content you will ever produce.",
        "In Kaneo, the help center has articles, collections, a page per locale, a custom domain, and article feedback. The AI assistant answers widget conversations from those articles, and questions it cannot answer become knowledge-gap drafts for your team to review.",
      ],
    },
    {
      heading: "Mistakes to avoid",
      body: [
        "Writing feature documentation instead of answers. Customers search for problems, not for menu names.",
        "One giant FAQ page. It is hard to search, impossible to link to a specific answer, and nobody maintains it.",
        "No owner. A help center without a named owner goes stale within a few releases. Give one person the job, and add updating articles to your definition of done for every release.",
      ],
    },
    {
      heading: "What to measure",
      body: [
        "Searches that return nothing are your best list of missing articles. Article feedback, the simple helpful or not helpful vote, shows which articles to rewrite first, and the comments people leave matter more than the ratio.",
        "Compare your most-viewed articles with your most common conversation topics. If a topic is high in both, the article exists but is not answering the question. If a topic is high in conversations and low in views, people cannot find the article.",
        "Be careful with deflection numbers. You cannot see the conversations that did not happen, so treat any deflection figure as a trend over time, not a precise count.",
      ],
    },
  ],
  faq: [
    {
      question: "How many articles does a help center need at launch?",
      answer:
        "Enough to answer the questions you get every week, which for most products is a few dozen at most. A small help center that answers the common questions beats a large one full of feature descriptions.",
    },
    {
      question: "Should a help center be public?",
      answer:
        "Usually yes. Public articles show up in search engines, help prospects evaluate you, and give an AI assistant something to answer from. Keep account-specific or contract-specific content behind login.",
    },
    {
      question:
        "What is the difference between a help center and documentation?",
      answer:
        "A help center answers customer questions in task form. Documentation explains how the product or API works in full. Developer products often need both, with help articles linking into the docs for detail.",
    },
    {
      question: "How often should help center articles be reviewed?",
      answer:
        "Review an article whenever the feature it covers changes, and review the whole help center at least once a quarter. Start with the articles that get the most views and the most not helpful votes.",
    },
  ],
  related: [
    { label: "Help center", href: "/product/help-center" },
    {
      label: "Set up an AI support agent on your own docs",
      href: "/guides/ai-support-agent-on-your-own-docs",
    },
    {
      label: "Shared inbox software for small teams",
      href: "/guides/shared-inbox-for-small-teams",
    },
    { label: "Kaneo vs Help Scout", href: "/help-scout-alternative" },
  ],
  updatedOn: "2026-12-01",
};
