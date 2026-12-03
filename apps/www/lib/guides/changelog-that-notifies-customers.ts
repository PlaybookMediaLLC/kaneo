import type { Guide } from "./types";

export const changelogThatNotifiesCustomers: Guide = {
  slug: "changelog-that-notifies-customers",
  question: "How do I keep a changelog that customers actually read?",
  title: "A Product Changelog That Notifies Customers",
  description:
    "How to write a product changelog customers read: what each entry needs, how often to publish, and how to notify subscribers and the customers who asked.",
  summary:
    "What separates a customer changelog from a commit log, what every entry needs, and who to notify when you publish.",
  answer:
    "Write each entry for the customer, not the engineer: say what changed, who it helps, and how to use it, in a few sentences with one image and a link to the help article. Publish on a steady rhythm, group small fixes together, and notify three groups every time: your subscribers, the customers who asked for the change, and your own support team before anyone else.",
  sections: [
    {
      heading: "Changelog, release notes, or commit log",
      body: [
        "A commit log is for engineers. It records every change in the code, in the code's language. Customers should never have to read it.",
        "A developer changelog sits in the repository and lists changes per version. The Keep a Changelog convention groups entries under Added, Changed, Deprecated, Removed, Fixed, and Security, and opens with a principle worth borrowing: changelogs are for humans, not machines.",
        "A product changelog is for customers. It covers what they will notice, in their words, and links to how to use it. This guide is about that one.",
      ],
    },
    {
      heading: "What every entry needs",
      items: [
        {
          name: "A date",
          body: "So readers can tell what is new since they last looked, and so support can match an entry to a customer's report.",
        },
        {
          name: "A title that names the outcome",
          body: "Export reports to CSV, not Reporting improvements. The title is often the only part people read, in an email subject or a widget.",
        },
        {
          name: "What changed and who it affects",
          body: "Two or three sentences. If only one plan or one role gets the change, say so up front.",
        },
        {
          name: "How to use it",
          body: "Where to find it and the first step, with a link to the full help article for anything more.",
        },
        {
          name: "One image or short clip",
          body: "Show the change in the interface. One clear screenshot beats three crowded ones.",
        },
        {
          name: "Where it came from",
          body: "If customers asked for it, say so and link the feedback request. It shows that asking works.",
        },
      ],
    },
    {
      heading: "What to publish, and how often",
      body: [
        "Publish anything a customer will notice: new features, changes to how something works, removals, and fixes to problems people reported. Skip internal refactors unless they change speed or reliability in a way users feel.",
        "A steady rhythm matters more than volume. Weekly or every two weeks suits most products. Group small fixes into one entry so the feed is not a wall of one-line notes.",
        "Announce removals and breaking changes before they happen, with a date and what to do instead, then again when they ship.",
      ],
    },
    {
      heading: "Who to notify",
      items: [
        {
          name: "Your support team, first",
          body: "Send the entry to the people who answer customers before it goes public, so nobody hears about a change from a customer.",
        },
        {
          name: "The customers who asked",
          body: "The most valuable notification you can send. They already care about the change, so they are the people most likely to try it.",
        },
        {
          name: "Subscribers",
          body: "Email for people who opted in to updates, with one entry or a short digest per message. Let them unsubscribe in one click.",
        },
        {
          name: "Everyone in the product",
          body: "A small badge or widget for active users. Keep it quiet: a notice that blocks work to announce a feature tends to get dismissed unread.",
        },
      ],
    },
    {
      heading: "Writing style",
      body: [
        "Write in the second person and in plain words: You can now export reports to CSV. Lead with the benefit, then the detail.",
        "Never write various bug fixes and improvements. Say what was broken and what happens now. If a fix is too small to describe, it is too small to announce.",
        "Keep each entry short enough to read in under a minute. Link out for depth rather than putting the whole help article in the changelog.",
      ],
    },
    {
      heading: "Doing it in Kaneo",
      body: [
        "Kaneo's changelog notifies your subscribers and the customers who asked for the change, and requests on the feedback board link to tasks on your project boards. The AI assistant also reads the changelog, so it can answer questions about new features in the widget.",
      ],
    },
    {
      heading: "How to measure it",
      body: [
        "Count replies to changelog emails, especially from customers who asked for the change. Replies are a better signal than opens. Watch unsubscribes per send: a rise can mean too many small entries.",
        "For each feature, check whether conversations asking for it stopped after the entry went out, and whether conversations asking how to use it started. The second kind tells you the help article needs work.",
      ],
    },
  ],
  faq: [
    {
      question: "What is the difference between a changelog and release notes?",
      answer:
        "The terms overlap. Release notes usually describe one version in detail, often for admins or developers. A product changelog is a running feed of customer-facing changes. Many teams publish both.",
    },
    {
      question: "How often should we publish changelog entries?",
      answer:
        "On a steady rhythm, weekly or every two weeks for most products. Batch small fixes into one entry. A regular cadence teaches customers to look.",
    },
    {
      question: "Should bug fixes go in the changelog?",
      answer:
        "Fixes for problems customers reported, yes, and tell the reporters directly. Purely internal fixes, no. Group small fixes together instead of posting each one.",
    },
    {
      question: "How do we notify only the customers who asked for a feature?",
      answer:
        "Record who asked at the time they ask, by linking the conversation to a feedback request. When the request ships, notify everyone linked to it. Kaneo does this from the changelog.",
    },
  ],
  related: [
    { label: "Roadmap and changelog", href: "/product/roadmap-changelog" },
    {
      label: "How to close the feedback loop",
      href: "/guides/close-the-feedback-loop",
    },
    {
      label: "How to publish a public roadmap",
      href: "/guides/public-roadmap",
    },
    { label: "Kaneo vs Featurebase", href: "/featurebase-alternative" },
  ],
  updatedOn: "2026-12-01",
};
