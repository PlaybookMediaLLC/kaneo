import type { Guide } from "./types";

export const howManySupportToolsDoYouNeed: Guide = {
  slug: "how-many-support-tools-do-you-need",
  question: "How many tools does a small support team need?",
  title: "How Many Tools Does a Small Support Team Need?",
  description:
    "The jobs a support stack has to cover, when each becomes necessary, what a stitched stack of separate tools costs, and when one product is the better choice.",
  summary:
    "The eight jobs a support stack does, when to add each one, what five separate tools cost compared with one product, and the hidden costs of stitching them together.",
  answer:
    "Most small teams need three jobs covered from the start: an inbox for email and chat, a help center, and a place to log feature requests with the customers who asked. An AI assistant, a status page, a public roadmap and a changelog come next. Bought separately, that is often four to six subscriptions, priced per seat, per tracked user and per AI resolution, with nothing linking a customer's request to the release that answers it. One product that covers the whole loop costs less for most small teams and keeps those links, but it will have fewer channels and less depth than the best single-purpose tools.",
  sections: [
    {
      heading: "The jobs a support stack has to do",
      body: [
        "Count jobs, not tools. Some tools cover several jobs and some jobs need a tool of their own. This is the full list for a software company that supports its customers and builds what they ask for.",
      ],
      table: {
        columns: [
          "Job",
          "What it does",
          "Usually needed",
          "Typical standalone tool",
        ],
        rows: [
          [
            "Shared inbox",
            "Email and chat in one queue, with an owner for every conversation",
            "From the first customer",
            "A help desk such as Help Scout, Zendesk or Front",
          ],
          [
            "Help center",
            "Articles customers can read without writing in",
            "Once the same questions arrive every week",
            "The help desk's knowledge base, or a docs site",
          ],
          [
            "Feature request log",
            "One list of requests with the customers who asked",
            "From the first feature request",
            "A feedback tool such as Canny or Featurebase, or a spreadsheet",
          ],
          [
            "AI assistant",
            "Answers common questions and drafts replies for agents",
            "Once a help center covers the common questions",
            "The help desk's AI add-on",
          ],
          [
            "Status page",
            "Tells customers about outages and maintenance",
            "Before your next outage",
            "A status page service",
          ],
          [
            "Public roadmap",
            "Shows what is planned, so customers stop asking",
            "When customers ask whether something is coming",
            "The feedback tool, or a public document",
          ],
          [
            "Changelog",
            "Announces what shipped and tells the people who asked",
            "From the first release worth announcing",
            "The feedback tool, or a blog",
          ],
          [
            "Project boards",
            "Plans the work behind each request",
            "Most teams already have one",
            "Jira, Linear, Trello or GitHub",
          ],
        ],
      },
    },
    {
      heading: "Start with three, add the rest on a trigger",
      body: [
        "Adding every tool on day one creates work nobody has time for. Add each job when a clear trigger shows up.",
      ],
      items: [
        {
          name: "Inbox, from day one",
          body: "As soon as two people answer the same address, you need ownership. A shared inbox with assignment and an unassigned view is the minimum.",
        },
        {
          name: "Help center, when you repeat yourself",
          body: "When you notice you have written the same answer three times in a week, write it once as an article. Ten good articles beat a hundred thin ones.",
        },
        {
          name: "Request log, from the first request",
          body: "Start recording who asked for what from the first request, even in a spreadsheet. This is the job teams skip longest and regret most, because the history cannot be rebuilt later.",
        },
        {
          name: "AI assistant, once the articles exist",
          body: "An assistant answers from your content. Without a help center it has little to say, so add it after the articles, and test it on real questions before it talks to customers.",
        },
        {
          name: "Status page, before the outage",
          body: "Set it up while things are calm. During an outage, one public page saves you from answering the same question in every conversation.",
        },
        {
          name: "Roadmap and changelog, when customers ask what is coming",
          body: "A roadmap answers the question before it reaches support, and a changelog tells customers what you shipped. Both work best when they read from the same list of requests.",
        },
      ],
    },
    {
      heading: "What a stitched stack costs",
      body: [
        "Here is what five people pay for a help desk plus a feedback tool, billed annually, at prices listed on each vendor's site and checked on December 1, 2026. These are entry prices. Higher plans, extra channels and add-ons cost more, and none of these stacks includes a status page.",
      ],
      table: {
        columns: [
          "Stack for five people",
          "Help desk seats",
          "Feedback, roadmap and changelog",
          "Monthly before AI usage",
          "AI pricing",
        ],
        rows: [
          [
            "Help Scout Standard + Canny Pro",
            "$125 (5 × $25)",
            "From $79",
            "From $204",
            "$0.75 per Envoy resolution",
          ],
          [
            "Intercom + Canny Pro",
            "From $145 (5 × $29)",
            "From $79",
            "From $224",
            "$0.99 per Fin outcome",
          ],
          [
            "Zendesk Suite Team + Canny Pro",
            "$275 (5 × $55)",
            "From $79",
            "From $354",
            "25 resolutions included, then $1.50 to $2.00 each",
          ],
          [
            "Kaneo Growth",
            "Included, unlimited members",
            "Included, plus status page and project boards",
            "$32",
            "5,000 replies included, then $10 per 1,000",
          ],
        ],
      },
    },
    {
      heading: "Costs that don't show up on the invoice",
      items: [
        {
          name: "Copying between tools",
          body: "Every request that moves from the help desk to the feedback tool is copied by someone. At a few minutes each, it adds up, and it is the first thing dropped on a busy day.",
        },
        {
          name: "Broken links between records",
          body: "The feedback tool knows a request has twelve votes. The help desk knows twenty customers asked about it in conversations. Neither knows about the other, so the count product sees is wrong.",
        },
        {
          name: "Integrations to maintain",
          body: "Syncs between tools break when either side changes, and someone on your team becomes the person who fixes them. Canny, for example, takes feedback from support through integrations with Intercom, Zendesk and others.",
        },
        {
          name: "Customer records in several places",
          body: "Each tool keeps its own list of customers, so an email change, a merged account, or a GDPR erasure request has to be handled in every one of them.",
        },
        {
          name: "Bills that grow on different measures",
          body: "One tool charges per seat, another per tracked user, another per AI resolution. Forecasting the total means forecasting three different things.",
        },
        {
          name: "Several logins and permission setups",
          body: "Every new teammate needs an account in each tool, and every departure needs each one removed.",
        },
      ],
    },
    {
      heading: "When separate tools are the right call",
      body: [
        "One product is not always the answer. If customers reach you by phone, SMS, WhatsApp or social media, you need a help desk built for those channels. If you sell on Shopify and want agents to edit orders from the conversation, an ecommerce help desk such as Gorgias is built for that.",
        "Depth matters too. A dedicated feedback tool may have more prioritization features than an all-in-one product, and a large help desk may have routing rules a small team will never need but a big one will. If one job is central to how your company works, the best tool for that job can be worth the extra cost and the copying.",
        "And if you already pay for a help desk that works well, adding a feedback board next to it may be the smaller change. The point is to keep the four links between conversation, request, work and customer, whichever tools you use.",
      ],
    },
    {
      heading: "Questions to ask before adding a tool",
      items: [
        {
          name: "Does it know who the customer is?",
          body: "A tool that cannot link a request or a conversation to a customer record cannot help you count demand or notify anyone.",
        },
        {
          name: "How does the price grow?",
          body: "Per seat, per tracked user, per resolution, per ticket, or flat. Work out what you would pay at twice your current size.",
        },
        {
          name: "How is AI priced?",
          body: "Per resolution, per seat, included in the plan, or on your own model key. The difference can be larger than the subscription itself.",
        },
        {
          name: "Can information flow back?",
          body: "When a request ships, can the tool tell the customers who asked, or does someone have to copy the list somewhere else?",
        },
        {
          name: "Can you get your data out?",
          body: "Check for an export or an API before you commit, so leaving later is a project and not a rescue.",
        },
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Kaneo is one product for the whole list: an inbox for the messenger widget (web and 4 native mobile SDKs), email, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack, a customer portal and GitHub issues, plus an AI assistant, a help center, a status page, feedback boards, a roadmap, a changelog and project boards. Requests stay linked to the conversations they came from and to the tasks that deliver them, and the changelog notifies the customers who asked.",
        "Starter is $10 a month ($8 billed yearly) for two members with 1,000 AI replies. Growth is $40 a month ($32 billed yearly) for unlimited members with 5,000 AI replies, and adds Autopilot, copilot drafts and every integration. Business is $120 a month ($96 billed yearly) with 20,000 replies, and you can connect your own OpenAI, Anthropic, or OpenRouter key in the Admin UI or REST API for unlimited replies. X/Twitter DMs, Telegram, and LINE are not currently supported.",
      ],
    },
  ],
  faq: [
    {
      question: "Can one person run support with a single tool?",
      answer:
        "Yes, and it is usually the right choice at that size. One person cannot keep five tools in sync. Pick one that covers the inbox, help center and request log, and add the rest as triggers appear.",
    },
    {
      question: "Does a small team need a status page?",
      answer:
        "If customers depend on your product being up, yes. It is quick to set up while things are calm, and it saves you from answering the same question in every conversation during an outage.",
    },
    {
      question: "Is a spreadsheet good enough for feature requests?",
      answer:
        "To start, yes, as long as every row has the customer and a link to the conversation. Teams usually move on when duplicates pile up, the counts stop matching, or nobody can tell who to notify.",
    },
    {
      question: "How do I compare per-seat and flat pricing?",
      answer:
        "Price both at your current team size and at double it, and add the AI charges you expect. Per-seat pricing is often cheaper for one or two people and more expensive as the team grows.",
    },
    {
      question: "What do all-in-one tools usually lack?",
      answer:
        "Niche channels and vertical depth. Kaneo ships web chat, email, Voice AI, WhatsApp, Instagram DM, Facebook Messenger, Discord, SMS, Slack, portal, and GitHub alongside Admin UIs and REST APIs for macros, SLA policies, visual DAG workflows, guardrails, action approvals, BYOK budgets, Help Center authoring, and status incidents — but does not currently support X/Twitter DMs, Telegram, LINE, or ecommerce-specific order editing like Gorgias.",
    },
  ],
  related: [
    { label: "Pricing", href: "/pricing" },
    { label: "All features", href: "/features" },
    { label: "Compare support tools", href: "/alternatives" },
    {
      label: "How AI customer support is priced",
      href: "/guides/ai-customer-support-pricing",
    },
    {
      label: "Shared inbox software for small teams",
      href: "/guides/shared-inbox-for-small-teams",
    },
  ],
  updatedOn: "2026-12-01",
};
