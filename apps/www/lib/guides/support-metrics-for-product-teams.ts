import type { Guide } from "./types";

export const supportMetricsForProductTeams: Guide = {
  slug: "support-metrics-for-product-teams",
  question:
    "Which support metrics show whether you're fixing the right things?",
  title: "Support Metrics That Show Whether You're Fixing the Right Things",
  description:
    "The support metrics that tell product teams whether fixes work: contact rate, volume by topic, reopens, customers waiting on requests, and before-and-after checks.",
  summary:
    "Service metrics versus product metrics, nine worth tracking with how to calculate them, before-and-after checks, metrics that mislead, and a one-page monthly report.",
  answer:
    "Response time and satisfaction scores tell you how well support answers. To see whether the product is getting better, track what customers contact you about and whether it falls after you ship: contacts per active customer, volume by topic, reopen rate, how many customers are waiting on open requests, and the time from first request to shipped and notified. If a fix worked, conversations about that topic should drop.",
  sections: [
    {
      heading: "Two kinds of support metrics",
      body: [
        "Most support dashboards measure the support team. That matters, but it cannot tell you whether the product is causing less work. For that you need a second set of numbers, built from the same conversations, that product and support look at together.",
      ],
      table: {
        columns: ["Kind", "Examples", "What it tells you", "Who acts on it"],
        rows: [
          [
            "Service metrics",
            "First response time, time to resolution, satisfaction score",
            "How quickly and how well support answers",
            "Support",
          ],
          [
            "Product metrics from support",
            "Contacts per customer, volume by topic, reopens, customers waiting on requests",
            "Whether the product generates less work and fewer problems over time",
            "Product and support together",
          ],
        ],
      },
    },
    {
      heading: "The metrics worth tracking",
      table: {
        columns: [
          "Metric",
          "How to calculate it",
          "Good trend",
          "Watch out for",
        ],
        rows: [
          [
            "Contact rate",
            "Conversations in a month divided by active customers that month",
            "Falling",
            "Raw conversation counts rise with growth, so always divide by customers",
          ],
          [
            "Volume by topic",
            "Conversations per topic or tag each month",
            "Top topics shrinking after you address them",
            "Inconsistent tagging. Keep the list of topics short",
          ],
          [
            "Reopen rate",
            "Conversations reopened divided by conversations resolved",
            "Falling",
            "Closing conversations early to hit response targets pushes it up",
          ],
          [
            "AI handoff rate",
            "AI conversations passed to a person divided by all AI conversations",
            "Falling as your help center improves",
            "A low rate can hide wrong answers. Check reopens on AI conversations too",
          ],
          [
            "Unanswered questions",
            "Questions neither the help center nor the AI could answer",
            "Falling",
            "Only useful if someone reviews and fills them",
          ],
          [
            "Requests with customers attached",
            "Requests linked to at least one customer divided by all requests",
            "Rising toward all of them",
            "A low share means you cannot count demand or notify anyone",
          ],
          [
            "Customers waiting",
            "Distinct customers attached to open requests",
            "Falling for your top requests",
            "Count customers, not votes or mentions",
          ],
          [
            "Time to close the loop",
            "Days from the first request to shipped and the requesters notified",
            "Falling",
            "Stops at shipped if nobody records the notice",
          ],
          [
            "Contacts after a release",
            "Conversations on a topic in the weeks after a fix, compared with before",
            "Falling for that topic",
            "Seasonal changes. Compare like with like",
          ],
        ],
      },
    },
    {
      heading: "Check before and after every fix",
      body: [
        "The most useful single habit is a before-and-after check. When you ship something meant to reduce support work, write down the topic it should affect and how many conversations that topic produced in the four weeks before. Four weeks after release, count again.",
        "Divide both counts by active customers, so growth does not hide a real improvement or fake one. If the topic did not fall, the fix may not have solved the problem customers had, customers may not know about it, or the help article still describes the old behavior. Each of those has a different remedy.",
        "Share the result with the team that built the fix. Engineers rarely see what happens to support volume after they ship, and it is one of the clearest signs their work mattered.",
      ],
    },
    {
      heading: "Metrics that mislead",
      items: [
        {
          name: "Total ticket count",
          body: "Rises with growth and falls when customers give up. On its own it says little about the product. Use contact rate instead.",
        },
        {
          name: "Average handle time",
          body: "Rewards rushing. It can improve while customers get worse answers, and it is skewed by a few very long conversations. If you track it, use the median.",
        },
        {
          name: "Satisfaction score alone",
          body: "Only customers who answer the survey are counted, and they rate the agent more than the product. A friendly agent explaining a bug still scores well.",
        },
        {
          name: "Deflection rate",
          body: "Counts customers who did not write in after reading an article. Some found the answer. Some gave up. Pair it with contact rate and reopens before you celebrate.",
        },
        {
          name: "Vote totals",
          body: "Measure how engaged your most active users are, not how many customers have the problem. Count distinct customers across support and the board.",
        },
      ],
    },
    {
      heading: "A one-page monthly report for product",
      body: [
        "Keep it to one page and the same format every month, so changes stand out. Five parts are enough.",
      ],
      items: [
        {
          name: "Contact rate and the top five topics",
          body: "This month against last month and the same month last year, with a sentence on anything that moved.",
        },
        {
          name: "Requests",
          body: "New requests, the five with the most customers waiting, and any request that gained many customers in a short time.",
        },
        {
          name: "Shipped and notified",
          body: "What shipped that customers asked for, how many customers were told, and how many days it took.",
        },
        {
          name: "Bugs and reopens",
          body: "Open bugs by severity, the reopen rate, and any bug that generated an unusual number of conversations.",
        },
        {
          name: "Gaps in self-service",
          body: "Questions the help center and AI could not answer, and which ones were fixed with new articles.",
        },
      ],
    },
    {
      heading: "Getting the numbers when your tools are separate",
      body: [
        "If support, feedback and engineering live in different tools, most of these numbers need a monthly export and a spreadsheet. Export conversations with their tags and customer emails from the help desk, requests with their customers from the feedback tool, and shipped items from the issue tracker. Join them on customer email.",
        "Two things make this possible. Every conversation needs a topic from a short, agreed list, and every request needs at least one customer attached. Without those, the joins fail and the report becomes guesswork.",
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Support reporting on every Kaneo plan covers volume, response times and reopens, and conversations can carry topics. Growth adds team reporting and knowledge gaps, the questions the AI assistant could not answer, for you to review and fill. Business adds demand scoring, feedback insights, visitor analytics and AI analytics. CSAT surveys come with Growth.",
        "Because conversations, requests and tasks share one workspace, the customers waiting on a request are attached to the request itself, not reconstructed in a spreadsheet each month, and the changelog notifies those customers when it ships.",
      ],
    },
  ],
  faq: [
    {
      question: "Are satisfaction scores useless?",
      answer:
        "No. They are a good measure of how customers feel about the help they received. They are a poor measure of whether the product is improving, so pair them with contact rate and volume by topic.",
    },
    {
      question: "What is a good contact rate?",
      answer:
        "It depends too much on your product, your customers and how you count to compare with other companies. Track your own trend, and look for drops after the changes you make.",
    },
    {
      question: "How do we tag conversations consistently?",
      answer:
        "Keep the list short, around ten topics, define each in a sentence, and review a sample of tagged conversations each month. Add a topic only when someone needs it for a decision.",
    },
    {
      question: "Should product own any support metrics?",
      answer:
        "Yes. Contact rate, volume by topic and customers waiting on requests reflect product decisions more than support performance. Product should review them as often as support does.",
    },
    {
      question: "How often should we review these numbers?",
      answer:
        "Monthly for the report, with a before-and-after check four weeks after each release meant to reduce support work.",
    },
  ],
  related: [
    { label: "All features", href: "/features" },
    { label: "Shared inbox", href: "/product/inbox" },
    {
      label: "How to prioritize feature requests",
      href: "/guides/prioritize-feature-requests",
    },
    {
      label: "Why customer requests get lost",
      href: "/guides/why-customer-requests-get-lost",
    },
    { label: "Pricing", href: "/pricing" },
  ],
  updatedOn: "2026-12-01",
};
