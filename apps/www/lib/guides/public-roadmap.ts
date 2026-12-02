import type { Guide } from "./types";

export const publicRoadmap: Guide = {
  slug: "public-roadmap",
  question: "Should I publish a public roadmap, and what should it include?",
  title: "Public Roadmap: What to Show and What to Leave Out",
  description:
    "How to publish a public roadmap: Now, Next and Later columns, what to leave out, how to word items, how often to update it, and how to link it to feedback.",
  summary:
    "When a public roadmap is worth it, how to structure it without dates, what to keep off it, and how to keep it from going stale.",
  answer:
    "Publish one if customers keep asking what is coming and someone can keep it current. Use three columns such as Now, Next, and Later instead of dates, describe the problems you are solving rather than the features you have specced, and link each item to the feedback requests behind it. Update it at least once a month, and move shipped items to your changelog so the roadmap never shows old work as upcoming.",
  sections: [
    {
      heading: "Why publish one",
      body: [
        "It answers the question when is this coming once, in public, instead of in a hundred support replies. It shows prospects where the product is going. And it lets customers react to plans before you build, when changing course is still cheap.",
        "It also has costs. Every item reads as a promise to someone, competitors can see your direction, and a roadmap that has not changed in six months tells everyone the product is stuck. Count the upkeep before you start.",
      ],
    },
    {
      heading: "When not to publish one",
      body: [
        "Skip it while the product is still finding its shape and plans change every few weeks. Skip it when most of your work is for named enterprise customers who would not want it shown. And skip it if nobody will own it. A stale public roadmap is worse than none.",
      ],
    },
    {
      heading: "A structure that holds up",
      items: [
        {
          name: "Now",
          body: "Work in progress. Things a customer could reasonably expect to see within weeks.",
        },
        {
          name: "Next",
          body: "Decided and queued. You intend to build these, but the order may change.",
        },
        {
          name: "Later",
          body: "Directions you are exploring. Say plainly that these are not commitments.",
        },
        {
          name: "Recently shipped",
          body: "The last few months of finished items, each linking to its changelog entry. It shows the roadmap moves.",
        },
      ],
    },
    {
      heading: "Why no dates",
      body: [
        "Dates on a public page become promises the moment a customer quotes them to their boss. Software estimates slip, and a missed public date costs more trust than the date ever earned.",
        "If you must show timing, use quarters at most, keep them on Now and Next only, and add a line saying they can change. Never put a date on Later.",
      ],
    },
    {
      heading: "Writing roadmap items",
      body: [
        "Name the outcome, not the project. Export reports to CSV tells a customer what they get. Reporting v2 tells them nothing and invites guesses.",
        "Add one sentence on why: the problem it solves and who has it. Link the feedback request behind it, so people can vote, comment, and follow along, and so you can notify them when it ships.",
        "Keep items at a similar size. A roadmap that lists a button color next to a new product line is hard to read and harder to trust.",
      ],
    },
    {
      heading: "What to leave off",
      body: [
        "Security fixes until they ship. Unannounced partnerships and pricing changes. Internal work such as refactors and infrastructure, unless customers will notice the result. Anything involving legal or contract terms.",
      ],
    },
    {
      heading: "Keeping it current",
      body: [
        "Give the roadmap one owner and a monthly review. Move items between columns, move shipped items to the changelog, and remove anything you dropped with a short note on the request explaining why. Silently deleting an item people voted for is the fastest way to lose their trust.",
        "Tie roadmap items to real work. Kaneo has feedback boards, a public roadmap, and a changelog in the same product, with requests linked to tasks on project boards, and each changelog entry notifies subscribers and the customers who asked.",
      ],
    },
    {
      heading: "How to measure it",
      body: [
        "Watch how long items sit in each column. An item in Now for three months is either stuck or mislabeled. Count the support conversations that ask when something is coming. A roadmap that works brings that number down, or at least makes the replies shorter.",
        "Check that every item you move to shipped gets a changelog entry and a notification to the people who asked. That step is where a roadmap earns its keep.",
      ],
    },
  ],
  faq: [
    {
      question: "Should a public roadmap have dates?",
      answer:
        "Usually not. Use Now, Next, and Later. If customers need timing, quarters on Now and Next with a note that plans can change is as specific as a public page should get.",
    },
    {
      question: "How detailed should a public roadmap be?",
      answer:
        "One line for the outcome and one sentence on why, with a link to the feedback request. Specs, designs, and estimates belong in your internal tools.",
    },
    {
      question: "What should we do when we drop an item from the roadmap?",
      answer:
        "Say so. Move the linked request to not planned, explain the reason in a sentence or two, and let the people who voted know. Quiet removals look like broken promises.",
    },
    {
      question:
        "What is the difference between a roadmap, a changelog, and a feedback board?",
      answer:
        "The feedback board holds what customers ask for. The roadmap shows what you decided to build. The changelog records what you shipped. Requests flow from one to the next.",
    },
  ],
  related: [
    { label: "Roadmap and changelog", href: "/product/roadmap-changelog" },
    {
      label: "How to run a customer feedback board",
      href: "/guides/customer-feedback-board",
    },
    {
      label: "A changelog that notifies customers",
      href: "/guides/changelog-that-notifies-customers",
    },
    { label: "Kaneo vs Canny", href: "/canny-alternative" },
  ],
  updatedOn: "2026-12-01",
};
