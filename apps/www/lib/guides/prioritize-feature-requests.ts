import type { Guide } from "./types";

export const prioritizeFeatureRequests: Guide = {
  slug: "prioritize-feature-requests",
  question: "How do I prioritize feature requests from customers?",
  title: "How to Prioritize Feature Requests From Customers",
  description:
    "How to prioritize customer feature requests on evidence: which signals to weigh, how to count demand honestly, which scoring methods help, and how to decide on a schedule.",
  summary:
    "Start from the problem, the signals worth weighing, five scoring methods compared, counting customers instead of votes, a decision rhythm, and the mistakes to avoid.",
  answer:
    "Weigh each request on evidence, not volume alone: how many distinct customers asked, which customers they are, how much the problem costs them, and how well it fits where the product is going, then set that against the effort. Count customers rather than votes or mentions, group requests by the problem behind them before choosing a solution, and decide on a fixed schedule so every request gets an answer: planned, not now, or no.",
  sections: [
    {
      heading: "Start from the problem, not the feature",
      body: [
        "Customers describe solutions. One asks for a CSV export, another for a Google Sheets integration, a third for an API endpoint. Read the conversations behind them and you may find all three want the same thing: to get their data into a spreadsheet their finance team already uses. Counted as features, each looks like a single request. Counted as a problem, it is three customers.",
        "So before scoring anything, group requests by the problem they describe. Keep the customers' own words on each request, because the quotes are what let you see the shared problem. Then choose the solution that solves it for the most of them, which is often not the one any single customer suggested.",
      ],
    },
    {
      heading: "The signals worth weighing",
      table: {
        columns: [
          "Signal",
          "What it tells you",
          "Where it comes from",
          "The trap",
        ],
        rows: [
          [
            "Distinct customers who asked",
            "How widespread the problem is",
            "Support conversations, board votes, sales notes",
            "Counting mentions, so one persistent customer looks like five",
          ],
          [
            "Which customers they are",
            "Whether demand comes from the customers you want more of",
            "Plan, company size, segment",
            "Letting one large account outweigh everyone else every time",
          ],
          [
            "How much it costs them",
            "Whether it is an annoyance or a reason to leave",
            "Asking what happens if it doesn't change",
            "Assuming everyone who asked feels equally strongly",
          ],
          [
            "Revenue at risk or at stake",
            "Churn and deals tied to the gap",
            "Support, success and sales notes",
            "A single deal turning into a roadmap commitment",
          ],
          [
            "Fit with your direction",
            "Whether it moves the product where you want it to go",
            "Your product strategy",
            "Using strategy as a reason to ignore evidence you dislike",
          ],
          [
            "Effort",
            "What it costs to build and maintain",
            "An engineering estimate",
            "False precision. A rough size is enough to compare",
          ],
        ],
      },
    },
    {
      heading: "Scoring methods compared",
      body: [
        "A scoring method will not make the decision for you, but it makes the reasons visible and the debate shorter. Pick one that matches how much data you have.",
      ],
      table: {
        columns: ["Method", "How it works", "Good for", "Watch out for"],
        rows: [
          [
            "Value versus effort",
            "Plot each request on two axes and start with high value, low effort",
            "Small teams, quick sorting",
            "Value becomes a gut feeling unless you tie it to customer counts",
          ],
          [
            "RICE",
            "Reach times impact times confidence, divided by effort",
            "Comparing many requests with some data behind them",
            "Precise-looking scores built on guesses",
          ],
          [
            "Kano",
            "Sort requests into basics customers expect, things where more is better, and things that delight",
            "Deciding what must exist before you add extras",
            "Needs customer research to sort accurately",
          ],
          [
            "MoSCoW",
            "Must, should, could and won't, for a fixed release",
            "Scoping a specific release or deadline",
            "Everything drifts into must",
          ],
          [
            "Opportunity scoring",
            "Ask how important each outcome is and how satisfied customers are today",
            "Finding important problems that are badly served",
            "Takes a survey to do properly",
          ],
        ],
      },
    },
    {
      heading: "Count customers, not votes",
      body: [
        "Votes on a public board are useful, but they come mostly from your most engaged users, and they reward requests that were posted early and written well. Customers who write to support but never visit a board are invisible in vote counts, and they are often the ones closest to leaving.",
        "Count distinct customers across every source: board votes, support conversations, sales calls and success check-ins. One customer who asked three times counts once. Two people from the same company count as two people and one company, and you should report both. Mark where each came from, so you can see whether a request is driven by prospects, new customers or long-standing ones.",
        "Finally, look at the people as well as the number. Ten customers on your smallest plan and two of your largest accounts are different kinds of evidence. Neither automatically wins, but you should know which one you are looking at.",
      ],
    },
    {
      heading: "Decide on a schedule",
      body: [
        "Requests that never get a decision are the main reason feedback lists rot. A fixed rhythm keeps the list moving and gives support something to tell customers.",
      ],
      items: [
        {
          name: "Daily or weekly triage",
          body: "A support lead merges duplicates, fixes vague titles, attaches missing customers, and routes bugs to engineering. No decisions on priority yet.",
        },
        {
          name: "Every two weeks: decide",
          body: "Product and support review new and growing requests. Each one ends the meeting as planned, not now, or no, with a sentence of reasoning recorded on the request.",
        },
        {
          name: "Every quarter: revisit",
          body: "Look again at the requests marked not now that gained the most customers since. Circumstances change, and a not now should not quietly become never.",
        },
        {
          name: "After each decision: reply",
          body: "Every status change goes back to the customers attached. A clear no is better for them than silence.",
        },
      ],
    },
    {
      heading: "Mistakes to avoid",
      body: [
        "Building for the loudest voice. The customer who emails every week is one customer. Check the count before you move a request up because of how often you hear about it.",
        "Promising dates during a support conversation. A date given to calm someone down becomes the thing they remember. Say planned, and give dates only when the team has committed to one.",
        "Leaving requests under review forever. A status that never changes tells customers nothing. Set a limit, such as two review cycles, after which a request gets a decision.",
        "Keeping sales requests on a separate list. Requests from prospects and from customers should sit on the same list, marked by source, so you can weigh them against each other instead of in separate meetings.",
        "Ignoring requests that never reach the board. If support conversations are not counted, your prioritization only reflects the customers who like filling in forms.",
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Kaneo keeps requests on feedback boards with votes, comments, statuses, tags and custom fields, and Autopilot, on Growth, adds requests it finds in support conversations as new posts or votes once a teammate accepts them. Each request keeps a link to the conversations it came from, so the customers' own words are one click away. Duplicate detection and merging keep votes on one post.",
        "On Business, demand scoring and feedback insights add up the voters and companies behind each request. When you decide, the status moves the request across the public roadmap, the request links to a task on a project board, and the changelog notifies the customers who asked when it ships.",
      ],
    },
  ],
  faq: [
    {
      question: "Should the most-requested feature always win?",
      answer:
        "No. The count is one input. A request from fewer customers can matter more if it blocks them entirely, fits your direction, or costs little to build. Use the count to start the conversation, not to end it.",
    },
    {
      question: "How should we weigh requests from large customers?",
      answer:
        "Record the company and its plan on every request, and look at both the number of customers and the accounts behind them. Give large accounts weight, but be wary of building features only one customer will use.",
    },
    {
      question: "What if sales needs a feature to close a deal?",
      answer:
        "Put it on the same list, marked as coming from sales, and weigh it with everything else. If it really is urgent, decide that openly in the review rather than through a side channel.",
    },
    {
      question: "How long should a request stay open without a decision?",
      answer:
        "Two review cycles is a reasonable limit. After that it should be planned, not now, or no. A request with no decision is a promise nobody made.",
    },
    {
      question: "Should we show customers how we prioritize?",
      answer:
        "Share the principles, not the scores. Explaining that you weigh how many customers are affected and how badly is reassuring. Publishing exact scores invites arguments about the numbers.",
    },
  ],
  related: [
    { label: "Feedback boards", href: "/product/feedback" },
    {
      label: "How to run a customer feedback board",
      href: "/guides/customer-feedback-board",
    },
    {
      label: "Should you publish a public roadmap?",
      href: "/guides/public-roadmap",
    },
    {
      label: "Support metrics that show what to fix",
      href: "/guides/support-metrics-for-product-teams",
    },
    { label: "Kaneo vs Canny", href: "/canny-alternative" },
  ],
  updatedOn: "2026-12-01",
};
