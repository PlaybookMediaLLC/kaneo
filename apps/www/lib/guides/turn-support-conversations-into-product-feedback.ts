import type { Guide } from "./types";

export const turnSupportConversationsIntoProductFeedback: Guide = {
  slug: "turn-support-conversations-into-product-feedback",
  question: "How do I turn support conversations into product feedback?",
  title: "How to Turn Support Conversations Into Product Feedback",
  description:
    "A practical process for capturing feature requests and bug reports from support conversations: what to record, who logs it, how to count it and when to review.",
  summary:
    "What counts as feedback, the six things to record, who logs it and when, the follow-up question to ask, counting rules, and where AI helps.",
  answer:
    "Capture each request while the conversation is still open, in the customer's own words, and add it to one shared list where every request appears once with its customers and conversations attached. Make logging faster than not logging: a short format, a clear rule about who logs, and one place to put it. Then review the list on a fixed schedule, merge duplicates without losing who asked, and tell customers when something changes.",
  sections: [
    {
      heading: "What counts as product feedback in support",
      body: [
        "Not everything a customer says about the product belongs on the product team's list. Sorting it at the point of capture saves product from wading through how-to questions, and saves the help center from missing the articles it should have.",
      ],
      items: [
        {
          name: "Feature requests",
          body: "The customer wants the product to do something it does not do yet. Log it as a request, even if you suspect it will never be built. The count is the point.",
        },
        {
          name: "Bug reports",
          body: "Something does not work as designed. These go through bug triage and on to engineering, but keep the customer attached so you can tell them when it is fixed.",
        },
        {
          name: "Usability problems",
          body: "The feature exists but the customer could not find it or could not make it work. These are product feedback too, and often the cheapest to fix.",
        },
        {
          name: "Missing integrations",
          body: "Requests to connect with another tool. Log them like feature requests, with the tool named, so you can see which integrations come up most.",
        },
        {
          name: "Plan and pricing friction",
          body: "The customer wants a feature from a higher plan or finds a limit too tight. Share these with whoever owns pricing, not only with product.",
        },
        {
          name: "Documentation gaps",
          body: "The product already does it, but the customer could not find out how. Fix these with a help center article rather than a product change.",
        },
      ],
    },
    {
      heading: "What to record for each request",
      body: [
        "Keep the format short enough that an agent can fill it in during the conversation. Six fields are enough.",
      ],
      table: {
        columns: ["Field", "Example", "Why it matters"],
        rows: [
          [
            "The problem, in their words",
            "I have to send this report to our accountant every Monday and I keep forgetting",
            "Keeps the request tied to a need instead of a feature name, so product can find a better solution",
          ],
          [
            "Customer and company",
            "Dana at a 12-person design studio",
            "Lets you count customers, not mentions, and tell them when it ships",
          ],
          [
            "Link to the conversation",
            "The help desk URL",
            "Lets product read the context or ask a follow-up question later",
          ],
          [
            "Plan or segment",
            "Growth plan, agency",
            "Shows whether demand comes from the customers you most want to keep",
          ],
          [
            "How much it matters to them",
            "Nice to have, important, or blocking",
            "Separates passing ideas from reasons to leave",
          ],
          [
            "Workaround offered",
            "Manual CSV export",
            "Tells you how painful the gap is, and what to say to the next customer who asks",
          ],
        ],
      },
    },
    {
      heading: "Who logs it, and when",
      body: [
        "The person handling the conversation logs the request before closing it. Not at the end of the week from memory, and not by forwarding the thread to someone else. Logging takes under a minute when the format is short, and it only gets harder as the details fade.",
        "Agents should log every request, not just the ones they think are good ideas. Filtering is product's job, and it works better with the full picture. A request that looks odd on its own may be the fifth version of the same underlying problem.",
        "If your team is larger, add a daily triage pass. One person, on a rotation, checks the new entries, merges duplicates, fixes vague titles, and flags anything urgent. Ten minutes a day keeps the list usable.",
      ],
    },
    {
      heading: "Ask one more question before you log it",
      body: [
        "Most requests arrive as a proposed solution. One follow-up question turns them into a problem product can work with, and customers usually appreciate being asked.",
      ],
      items: [
        {
          name: "What are you trying to get done?",
          body: "Moves the conversation from the feature they named to the job behind it. The answer is often more useful than the original request.",
        },
        {
          name: "How are you handling it today?",
          body: "Reveals the workaround and how much effort it costs them. A painful workaround is a strong signal.",
        },
        {
          name: "How often does this come up for you?",
          body: "Separates a weekly frustration from a once-a-year task.",
        },
        {
          name: "What happens if it doesn't change?",
          body: "The clearest way to find out whether a request is a nice-to-have or a reason to leave. Ask it plainly and record the answer.",
        },
      ],
    },
    {
      heading: "Keep the counts honest",
      body: [
        "A list of requests is only useful for prioritizing if the counts mean something. Agree on a few rules and apply them every time.",
      ],
      table: {
        columns: ["Situation", "How to count it"],
        rows: [
          [
            "The same customer asks twice",
            "One customer. Add the second conversation to the request as more context.",
          ],
          [
            "Two people from the same company ask",
            "Two people, one company. Report both numbers.",
          ],
          [
            "The same need, phrased differently",
            "Merge into one request and keep both quotes and both customers.",
          ],
          [
            "A vote on a public board with no conversation",
            "Count the customer and mark the source as the board.",
          ],
          [
            "A request raised on a sales call",
            "Count it and mark the source as sales, so you can see where demand comes from.",
          ],
          [
            "An internal idea with no customer",
            "Keep it, but on a separate list or clearly marked, so it does not inflate customer demand.",
          ],
        ],
      },
    },
    {
      heading: "Review on a schedule and report back",
      body: [
        "Every two weeks, the product owner and the support lead look at the list together: what is new, which requests gained the most customers, and which ones need a decision. Each decision becomes a status change on the request, and each status change becomes a reply to the customers attached to it.",
        "Then tell the support team what happened to the requests they logged. A short note in the team channel, listing what was planned, declined or shipped, is enough. Agents who see their logging lead somewhere keep logging. Agents who never hear back stop.",
      ],
    },
    {
      heading: "Where AI helps, and where a person should decide",
      body: [
        "AI is good at the tedious half of this work. It can read closed conversations and spot requests an agent forgot to log, suggest a clear title, and point out that a new request matches one you already have. That catches the requests that would otherwise vanish when a busy agent closes a thread.",
        "A person should still accept each one. AI can read a complaint as a request, or merge two needs that only look alike. Treat its suggestions as a queue to review, not as entries that go straight onto the board.",
        "In Kaneo, Autopilot finds feature requests and bug reports in closed conversations and resolved tickets and suggests each as a new post or a vote on an existing one. A teammate accepts each suggestion, and the post keeps a link to the conversation it came from. Feedback boards have votes, comments, statuses, tags, custom fields, a triage queue and duplicate detection. Autopilot comes with Growth, at $40 a month ($32 billed yearly) with unlimited members.",
      ],
    },
  ],
  faq: [
    {
      question:
        "Should support agents decide whether a request is a good idea?",
      answer:
        "No. Agents should log every request and leave the judgment to product. Their job is to capture the problem accurately, with the customer attached, so that product can see the full pattern.",
    },
    {
      question:
        "What if the customer asks for something the product already does?",
      answer:
        "That is a documentation gap, not a feature request. Answer the customer, then write or improve the help center article so the next person finds it on their own.",
    },
    {
      question: "Do we need a public feedback board?",
      answer:
        "No. A private list works fine for capturing requests from support. A public board adds votes from customers who never contact support, which is useful once you have enough customers to make the counts meaningful. Kaneo boards can be public or private.",
    },
    {
      question: "How do we get agents to actually log requests?",
      answer:
        "Make it quick, make it part of closing the conversation, and show them what happened to the requests they logged. Visible outcomes do more than reminders.",
    },
    {
      question: "Can AI do the logging for us?",
      answer:
        "It can do much of the spotting. Tools that read closed conversations catch requests agents missed. Keep a person in the loop to accept each suggestion, so the list stays accurate.",
    },
  ],
  related: [
    { label: "Feedback boards", href: "/product/feedback" },
    { label: "AI assistant", href: "/product/ai" },
    {
      label: "How to run a customer feedback board",
      href: "/guides/customer-feedback-board",
    },
    {
      label: "Why customer requests get lost",
      href: "/guides/why-customer-requests-get-lost",
    },
    {
      label: "How to prioritize feature requests",
      href: "/guides/prioritize-feature-requests",
    },
  ],
  updatedOn: "2026-12-01",
};
