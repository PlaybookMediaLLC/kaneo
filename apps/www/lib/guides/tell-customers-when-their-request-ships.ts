import type { Guide } from "./types";

export const tellCustomersWhenTheirRequestShips: Guide = {
  slug: "tell-customers-when-their-request-ships",
  question: "How do I tell customers when the feature they asked for ships?",
  title: "How to Tell Customers When the Feature They Asked For Ships",
  description:
    "How to notify the customers who asked for a feature on the day it ships: building the list, choosing the channel, what to write, and the edge cases to plan for.",
  summary:
    "Why the shipped message matters, how to build the list before launch, which channel to use, templates, edge cases, and how to do it with separate tools.",
  answer:
    "Keep a list of who asked for each request from the day they ask, then send each of them a short, personal note on the day the feature ships. Name what they asked for, say it is live, and link to how to use it. Send one message per person even if they asked several times, reply in the original conversation where you can, and publish a changelog entry for everyone else.",
  sections: [
    {
      heading: "Why the shipped message matters",
      body: [
        "The day a requested feature ships is the one moment a customer learns that asking works. A short note that says you asked for this, and here it is, does more for the relationship than any campaign, and it costs almost nothing to send.",
        "It also has practical returns. Customers who hear about the feature start using it, so you learn sooner whether it solved their problem. They stop relying on the workaround support gave them. And their replies often contain the next request, from the people most likely to use it.",
        "Without the message, the feature still ships, but the customers who asked for it find out by accident, or not at all. Some of them keep asking support for something that already exists.",
      ],
    },
    {
      heading: "Build the list before you ship",
      body: [
        "You cannot notify people you did not record. The list has to be built as requests come in, not reconstructed in the week before launch. Every time someone asks, attach them to the request: the person, their company, the conversation, and a quote of what they needed.",
        "Requests arrive from several places, so the list does too. Support conversations, votes and comments on a feedback board, sales and onboarding calls, and posts in a community forum can all point at the same request. Merge them into one list of people.",
        "A day or two before launch, freeze and clean the list. Remove duplicates so nobody gets two messages. Check for contacts who have left their company, and find another contact at that account. Flag customers who are no longer customers, and decide separately whether to write to them.",
        "Then check who can actually use the feature. If it ships only on some plans, or only to part of your customers at first, split the list and write to each group differently.",
      ],
    },
    {
      heading: "Where to send it",
      body: [
        "The best channel is the one the customer used to ask. A reply in the original conversation carries the context with it, so the customer does not have to remember what they asked for or when.",
      ],
      table: {
        columns: ["Channel", "Best for", "Watch out for"],
        rows: [
          [
            "Reply in the original conversation",
            "Customers who asked through support",
            "Old threads may be closed. Reopen them or reference the original request in the first line.",
          ],
          [
            "Personal email",
            "Anyone you have an address for",
            "Send it from a person, not a no-reply address, and keep it short. It should not read like a newsletter.",
          ],
          [
            "In-app or widget message",
            "Customers who use the product often",
            "Misses people who stopped logging in, who may be the ones waiting for this feature.",
          ],
          [
            "Comment on the feedback post",
            "Customers who voted or commented",
            "Only reaches people who follow the post, and only if they get notified.",
          ],
          [
            "Changelog entry",
            "Everyone, including people who never asked",
            "Not personal. Use it alongside direct messages, never instead of them.",
          ],
        ],
      },
    },
    {
      heading: "What to write",
      body: [
        "Name the request in the first line, say it is live, link to a short guide, and thank them. Two to four sentences is enough.",
      ],
      items: [
        {
          name: "Asked through support",
          body: "In March you asked whether reports could go out automatically every Monday. As of today they can. Here is a two-minute guide to scheduling one. Thanks for asking. It is a big part of why we built it.",
        },
        {
          name: "Voted on the board",
          body: "You voted for scheduled reports on our feedback board, and they are live today. Here is how to set one up. If it does not quite fit how you work, reply and tell us. We read every answer.",
        },
        {
          name: "Shipped part of the request",
          body: "You asked for scheduled reports by email and to Slack. Email scheduling is live today. Slack is not built yet, and we will tell you when it is. Here is how to set up the email version in the meantime.",
        },
        {
          name: "Asked a long time ago",
          body: "Over a year ago you asked about scheduled reports. It took longer than we would have liked, but they are live today. Here is how they work. Thanks for your patience.",
        },
        {
          name: "Changelog entry",
          body: "Scheduled reports. Send any report by email on a daily, weekly or monthly schedule. Many of you asked for this, and the help article walks through setting one up.",
        },
      ],
    },
    {
      heading: "Timing and edge cases",
      table: {
        columns: ["Situation", "What to do"],
        rows: [
          [
            "The feature is live for everyone",
            "Send the messages the same day, while the people who built it can still answer follow-up questions quickly.",
          ],
          [
            "It is behind a flag or rolling out gradually",
            "Tell each customer when it reaches them, not when the rollout starts.",
          ],
          [
            "It is only on some plans",
            "Tell customers who can use it that it is live. Tell the others which plan includes it, plainly and without a sales pitch.",
          ],
          [
            "You built something different from what was asked",
            "Explain what you built and why, and ask whether it solves their problem. Their answer is useful either way.",
          ],
          [
            "The contact has left the company",
            "Write to another contact at the same account and mention who originally asked.",
          ],
          [
            "The customer has since canceled",
            "A single short note is reasonable if they left partly over this gap. Do not add them to marketing lists.",
          ],
          [
            "You decided not to build it",
            "Use the same list to send a clear no, with a reason and a workaround if there is one.",
          ],
        ],
      },
    },
    {
      heading: "Doing it with separate tools",
      body: [
        "If your help desk, feedback tool and changelog are separate products, the notice is still doable, just manual. Export the list of people attached to the request from the feedback tool. For each one, find the original conversation in the help desk. Send the replies from the help desk so they thread with the original conversation, or use a mail merge for people who asked elsewhere.",
        "Keep a record that each person was told, such as a note on the request or a column in your sheet. Without it, nobody can check later whether the loop closed, and someone may get the same message twice.",
        "The weak point is the first link. If requests in the feedback tool do not record who asked through support, the list will be missing exactly the people who took the trouble to write in.",
      ],
    },
    {
      heading: "Doing it in Kaneo",
      body: [
        "In Kaneo, each request on a feedback board keeps the customers who asked, whether they voted on the board or the request came from a support conversation, and requests link to tasks on project boards. The changelog notifies your subscribers and the customers who asked, on every plan.",
        "Through the REST API, a release can be drafted from the tasks it contains. Kaneo writes a changelog draft grouped by board for you to approve. On approval, the linked requests move to shipped, linked open tickets close with a note, and each person who asked gets one personal message, even if they asked in more than one place.",
      ],
    },
    {
      heading: "How to check it worked",
      body: [
        "For every shipped request, check that a notice went out, to how many people, and how many days after launch. The goal is everyone on the list, on launch day.",
        "Count replies to the notices. Replies show customers noticed, and they are the earliest feedback on the new feature.",
        "Watch for customers asking for something you already shipped. Each one is someone who should have been on a list and was not, which usually points back to a request that was never recorded.",
      ],
    },
  ],
  faq: [
    {
      question: "Should the message come from a person or from the company?",
      answer:
        "From a person, ideally the one who handled the original conversation or someone on the team that built the feature. A named sender with a real reply address gets read and answered.",
    },
    {
      question: "What if we only shipped part of what they asked for?",
      answer:
        "Say so. Tell them what is live, what is not, and whether the rest is planned. Customers handle a partial answer well when it is honest, and badly when they discover the gap themselves.",
    },
    {
      question: "How soon after launch should we send it?",
      answer:
        "The same day. Waiting a few weeks means some customers will have found out another way, given up on the workaround, or moved on.",
    },
    {
      question: "Is a changelog entry enough?",
      answer:
        "No. A changelog reaches people who read changelogs. The customers who asked deserve a direct message that names their request. Publish the entry as well, for everyone else.",
    },
    {
      question: "What if dozens of people asked for the same thing?",
      answer:
        "Automate the routine messages so nobody is missed, and write personally to the few who asked first, asked most often, or depended on the change most.",
    },
  ],
  related: [
    { label: "Roadmap and changelog", href: "/product/roadmap-changelog" },
    {
      label: "A changelog that notifies customers",
      href: "/guides/changelog-that-notifies-customers",
    },
    {
      label: "How to close the feedback loop",
      href: "/guides/close-the-feedback-loop",
    },
    {
      label: "Why customer requests get lost",
      href: "/guides/why-customer-requests-get-lost",
    },
    { label: "Kaneo vs Canny", href: "/canny-alternative" },
  ],
  updatedOn: "2026-12-01",
};
