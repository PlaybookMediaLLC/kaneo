import type { Guide } from "./types";

export const customerFeedbackBoard: Guide = {
  slug: "customer-feedback-board",
  question: "How do I run a customer feedback board?",
  title: "How to Run a Customer Feedback Board",
  description:
    "How to run a customer feedback board: what each post needs, statuses that work, merging duplicates, reading votes properly, and replying when you ship.",
  summary:
    "How to set up a feedback board, which statuses to use, how to read votes, and how to keep it from turning into a graveyard.",
  answer:
    "A feedback board is a list of requests where customers post ideas, vote, and comment, and where you show what you decided. It works when every post gets a status within a week or two, duplicates are merged, votes are treated as one signal among several, and the people who asked hear back when something ships or is declined. Without those habits it becomes a public list of ignored requests.",
  sections: [
    {
      heading: "What a feedback board is for",
      body: [
        "It puts requests in one place. Without a board, feedback is spread across the inbox, sales call notes, chat threads, and someone's memory. With one, you can see how many people want the same thing and what problem they are trying to solve.",
        "It also shows customers they were heard. A request with a status and a reply from the team tells the customer something happened, even when the answer is not yet, or no.",
        "It is not a support channel and not a promise. Bugs belong in the inbox, where someone owns them. And a request on the board is a signal for the product team to weigh, not a commitment to build.",
      ],
    },
    {
      heading: "Set up the board",
      items: [
        {
          name: "Boards",
          body: "Start with one or two, such as Feature requests and Integrations. Each extra board splits votes and gives customers one more place to look.",
        },
        {
          name: "Posts",
          body: "A clear title, a description of the problem, and who asked. Edit vague titles: Better reporting tells you nothing, Export reports to CSV tells you what to build.",
        },
        {
          name: "Visibility",
          body: "Public boards gather more input and show your direction to prospects. Private boards suit enterprise customers whose requests reveal their plans. Many teams run one of each.",
        },
        {
          name: "Moderation",
          body: "Someone reads every new post, fixes the title, merges duplicates, and moves bug reports to the inbox. Make it a daily task with a named owner.",
        },
      ],
    },
    {
      heading: "Statuses that work",
      table: {
        columns: ["Status", "What it means", "What the customer should see"],
        rows: [
          [
            "Under review",
            "Read, not decided yet",
            "A short reply asking about their use case",
          ],
          [
            "Planned",
            "Decided, not started",
            "The item on your public roadmap",
          ],
          ["In progress", "Being built", "No date unless you are sure of it"],
          [
            "Shipped",
            "Live for customers",
            "A changelog entry and a direct notification",
          ],
          [
            "Not planned",
            "Decided against, for now",
            "The reason, in one or two sentences",
          ],
        ],
      },
    },
    {
      heading: "Read votes carefully",
      body: [
        "Votes measure who found the board and bothered to click, not who matters most to your business. Large customers may never visit it. Their requests tend to come through account managers and support.",
        "So treat the vote count as one input. Weigh it alongside requests logged by support and sales, the customer segments asking, how the request fits your direction, and what it would cost to build.",
        "The comments are worth more than the count. Five comments that explain the same underlying problem tell you more than fifty silent votes for a vaguely worded feature.",
      ],
    },
    {
      heading: "Feed it from support",
      body: [
        "Most feedback arrives in support conversations, not on the board. When a customer asks for something in a chat or email, log it on the board for them with the customer attached, so they count toward the request and can be told when it ships.",
        "In Kaneo, Autopilot spots feedback in support conversations so it does not stay buried in the inbox. Boards have votes, comments, statuses, and duplicate merging, and each request can link to a task on a project board, so anyone can see where the work stands.",
      ],
    },
    {
      heading: "Mistakes to avoid",
      items: [
        {
          name: "The graveyard",
          body: "Hundreds of posts with no status and no reply. It tells customers you do not read the board, which is worse than having no board.",
        },
        {
          name: "Never saying no",
          body: "Leaving everything open avoids hard conversations and teaches customers that open means nothing. A clear not planned with a reason is a kind answer.",
        },
        {
          name: "Duplicates splitting the count",
          body: "Five posts asking for the same thing look like five small requests. Merge them, and make sure voters and followers move to the surviving post.",
        },
        {
          name: "Letting votes set the roadmap",
          body: "The loudest requests are not always the most important. Use the board to understand problems, then decide.",
        },
      ],
    },
    {
      heading: "How to measure it",
      body: [
        "Track the share of posts with a status other than new, and the median time from a new post to the first team reply. Both tell you whether anyone is reading.",
        "Each quarter, count the requests you shipped and check that every one of them led to a notification to the people who asked. If you ship things and nobody hears, the board is costing you goodwill instead of earning it.",
      ],
    },
  ],
  faq: [
    {
      question: "Should a feedback board be public?",
      answer:
        "Usually. Public boards gather more input, reduce duplicate requests in support, and show prospects that you listen. Use a private board for customers whose requests are confidential.",
    },
    {
      question: "Should customers see vote counts?",
      answer:
        "Showing counts helps customers find popular requests and add their voice there instead of posting a duplicate. The risk is that people read a high count as a promise, so pair counts with clear statuses.",
    },
    {
      question: "How do I handle requests we will never build?",
      answer:
        "Mark them not planned, explain why in a sentence or two, and close comments if the discussion goes in circles. A clear no is easier to live with than silence.",
    },
    {
      question:
        "What is the difference between a feedback board and a roadmap?",
      answer:
        "The board collects what customers ask for. The roadmap shows what you decided to build. Planned requests move from the board onto the roadmap, and shipped ones move to the changelog.",
    },
  ],
  related: [
    { label: "Feedback boards", href: "/product/feedback" },
    { label: "Kaneo vs Canny", href: "/canny-alternative" },
    { label: "Kaneo vs Featurebase", href: "/featurebase-alternative" },
    {
      label: "How to publish a public roadmap",
      href: "/guides/public-roadmap",
    },
    {
      label: "How to close the feedback loop",
      href: "/guides/close-the-feedback-loop",
    },
  ],
  updatedOn: "2026-12-01",
};
