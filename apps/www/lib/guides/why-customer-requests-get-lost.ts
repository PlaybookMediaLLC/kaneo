import type { Guide } from "./types";

export const whyCustomerRequestsGetLost: Guide = {
  slug: "why-customer-requests-get-lost",
  question: "Why do customer requests get lost between support and product?",
  title: "Why Customer Requests Get Lost Between Support and Product",
  description:
    "Where customer requests disappear between the support inbox and the product team, what that costs, and the four links that keep every request traceable.",
  summary:
    "How a request disappears, where it usually happens, what the gap costs, the four links that keep a request traceable, and a one-week audit to find your own leaks.",
  answer:
    "Requests get lost because support and product work in separate tools with nothing linking them. A customer asks in the inbox, an agent answers, the conversation closes, and the request survives only inside that closed thread. Nobody can count how many customers asked for the same thing, product decides without that evidence, and when the feature ships nobody knows who to tell. The fix is four links: from the conversation to the request, from the request to the customers, from the request to the work, and from the finished work back to those customers.",
  sections: [
    {
      heading: "How a request disappears",
      body: [
        "Follow one request. A customer writes in asking whether they can schedule a report to go out every Monday. The agent checks, finds it is not possible, apologizes, offers a manual export as a workaround, and says they will pass the idea on. The customer thanks them and the conversation is marked resolved.",
        "Passing it on usually means a tag on the conversation, a message in a product channel in Slack, or a line in a spreadsheet. Each of those is a dead end. The tag is only visible to people who search the help desk. The chat message scrolls away in a day. The spreadsheet belongs to whoever started it and stops being updated when they get busy.",
        "Months later, a product manager asks whether customers want scheduled reports. Someone remembers that a few people asked. Nobody can say how many, which accounts, or how much it mattered to them. The feature gets built anyway, or it does not, and either way the customers who asked never hear about it.",
      ],
    },
    {
      heading: "Where requests usually disappear",
      items: [
        {
          name: "Closed conversations",
          body: "The most common leak. The agent answered the question that was asked, so the conversation is done, and the request inside it is now archived along with everything else.",
        },
        {
          name: "Tags nobody reports on",
          body: "A feature-request tag feels like logging, but a tag says nothing about what was requested. Fifty conversations tagged feature request could be fifty different features or the same one fifty times.",
        },
        {
          name: "Chat messages to the product team",
          body: "Posting a request in a shared channel gets a quick reaction and no record. There is no count, no customer attached, and no way to find it again when the feature is planned.",
        },
        {
          name: "One person's spreadsheet",
          body: "Often the most accurate record a company has, and the most fragile. It depends on one person's habits, rarely links back to the conversation, and goes stale the week they change roles.",
        },
        {
          name: "Duplicates in the feedback tool",
          body: "When requests do reach a feedback board, the same need shows up as five posts with different titles. Votes split across them, so each looks minor, and merging later often drops the customers attached to the duplicates.",
        },
        {
          name: "Sales and success notes",
          body: "Requests raised on calls go into CRM notes or meeting docs that neither support nor product reads. They are often the requests tied to the most revenue.",
        },
      ],
    },
    {
      heading: "Why it happens: one request, several owners and tools",
      body: [
        "No one is careless here. The problem is structural: a request passes through several teams, each team works in its own tool, and the request has to be copied by hand at every step. Each copy drops something.",
      ],
      table: {
        columns: ["Stage", "Owned by", "Usually lives in", "What gets lost"],
        rows: [
          ["Customer asks", "Support", "Help desk inbox", "Nothing yet"],
          [
            "Agent answers",
            "Support",
            "Help desk",
            "The request itself, once the conversation closes",
          ],
          [
            "Logged as feedback",
            "Support or product",
            "Feedback tool or spreadsheet",
            "The link to the conversation and the customer's own words",
          ],
          [
            "Prioritized",
            "Product",
            "Roadmap or planning doc",
            "How many customers asked, and which ones",
          ],
          [
            "Built",
            "Engineering",
            "Issue tracker",
            "Which customers are waiting for it",
          ],
          [
            "Shipped",
            "Product or marketing",
            "Changelog or blog",
            "The list of people to tell",
          ],
        ],
      },
    },
    {
      heading: "What the gap costs",
      body: [
        "Product decides on anecdote. Without a count, the requests that get built are the ones raised by the loudest customer, the biggest account, or whoever spoke to the product manager last. Quiet customers with the same problem do not register.",
        "Support repeats itself. Agents answer the same request again and again, each time writing the same workaround, because there is no shared answer to point to and no way to say the request is already planned.",
        "Customers stop asking. When nobody replies after a request, customers learn that asking does nothing. Some keep their workaround forever, some ask a competitor's sales team instead, and you lose the signal you most need.",
        "Shipped work goes unnoticed. A feature built because customers asked for it lands with a changelog post most of them never read. The people who would have been happiest to hear about it are the ones nobody told.",
        "Support stops logging. When agents see nothing happen to the requests they pass on, they stop passing them on. The data gets worse precisely when product starts relying on it.",
      ],
    },
    {
      heading: "The four links that keep a request traceable",
      body: [
        "Every fix for this problem, from a careful spreadsheet to a dedicated tool, comes down to keeping four links intact. If any one breaks, the loop cannot close.",
      ],
      table: {
        columns: [
          "Link",
          "Question it answers",
          "Low-tech way to keep it",
          "What breaks without it",
        ],
        rows: [
          [
            "Conversation to request",
            "Where did this come from, in the customer's words?",
            "Paste the conversation link and a quote into the request",
            "Context is gone, and nobody can go back to ask a follow-up",
          ],
          [
            "Request to customers",
            "How many people asked, and who are they?",
            "A list of customer emails and companies on each request",
            "You count mentions instead of customers, and cannot notify anyone",
          ],
          [
            "Request to work",
            "Is anyone building this?",
            "Link the task or issue from the request, and the request from the task",
            "Support cannot answer whether it is planned",
          ],
          [
            "Work back to customers",
            "Who do we tell when it ships?",
            "Check the request's customer list before closing the task",
            "The feature ships and nobody who asked hears about it",
          ],
        ],
      },
    },
    {
      heading: "Run a one-week leak audit",
      items: [
        {
          name: "Pick three shipped features",
          body: "Choose three things you shipped in the last six months that customers had asked for. Recent enough that people remember, old enough that the loop should have closed.",
        },
        {
          name: "Trace each one back",
          body: "For each feature, find every customer who asked. Search the help desk, the feedback board, chat channels and CRM notes. Write down where you found each one and how long it took.",
        },
        {
          name: "Check who was told",
          body: "For each customer you found, check whether anyone told them the feature shipped. Count the ones who heard directly, the ones who could only have seen a general announcement, and the ones who heard nothing.",
        },
        {
          name: "Sample closed conversations",
          body: "Read 50 recently closed conversations and mark every request in them. Then check how many of those requests made it into any record outside the help desk.",
        },
        {
          name: "Mark where each link broke",
          body: "For every request that went missing, note which of the four links failed. Most teams find one link fails far more than the others, and that is the one to fix first.",
        },
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Kaneo puts the inbox, AI assistant, help center, status page, feedback boards, roadmap, changelog and project boards in one product, so the four links are connections between records in one place instead of copies between tools.",
        "Autopilot reads closed conversations and resolved tickets, finds feature requests and bug reports, and suggests each as a new post or as a vote on an existing one. A teammate reviews each suggestion, and accepted ones stay linked to the conversation they came from. Duplicate detection and merging keep votes on one request.",
        "Requests link to tasks on project boards, and a task shows the requests behind it and the customers who asked. When the work ships, the changelog notifies subscribers and the customers who asked. Plans start at $10 a month for two members, and Autopilot comes with Growth at $40 a month ($32 billed yearly) for unlimited members.",
        "If you keep separate tools, the same four links still apply. Put a conversation link and a customer list on every request, and check that list before you close the work.",
      ],
    },
  ],
  faq: [
    {
      question: "Isn't a feature-request tag in the help desk enough?",
      answer:
        "Rarely. A tag tells you a conversation contained a request, not which request. To count demand you need each request recorded once, with every customer who asked attached to it.",
    },
    {
      question: "Who should own customer requests, support or product?",
      answer:
        "Support owns capturing them, because support hears them first. Product owns deciding on them. The handoff works when both teams look at the same list instead of each keeping their own.",
    },
    {
      question: "Should we count votes or customers?",
      answer:
        "Customers. Votes on a public board come mostly from your most engaged users, while support conversations capture the quiet ones. Count distinct customers across every source, and note where each came from.",
    },
    {
      question: "How often should product look at requests from support?",
      answer:
        "Every two weeks works for most small teams. What matters more than the interval is that each review ends with decisions, and that customers hear about those decisions.",
    },
    {
      question:
        "Can one product really replace a help desk and a feedback tool?",
      answer:
        "For many small and mid-size teams, yes. It depends on the channels you need. Kaneo covers chat, email, a customer portal, GitHub issues and Slack, but not phone, SMS, WhatsApp or social media, so teams that rely on those will want a dedicated help desk.",
    },
  ],
  related: [
    {
      label: "Turn support conversations into product feedback",
      href: "/guides/turn-support-conversations-into-product-feedback",
    },
    {
      label: "Tell customers when their request ships",
      href: "/guides/tell-customers-when-their-request-ships",
    },
    {
      label: "How many tools a small support team needs",
      href: "/guides/how-many-support-tools-do-you-need",
    },
    { label: "Feedback boards", href: "/product/feedback" },
    { label: "All features", href: "/features" },
  ],
  updatedOn: "2026-12-01",
};
