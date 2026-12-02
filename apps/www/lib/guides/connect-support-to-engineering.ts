import type { Guide } from "./types";

export const connectSupportToEngineering: Guide = {
  slug: "connect-support-to-engineering",
  question:
    "How do I connect support to engineering without flooding the issue tracker?",
  title:
    "How to Connect Support to Engineering Without Flooding the Issue Tracker",
  description:
    "How to get bug reports and requests from support to engineering without duplicate tickets: a triage step, what a good escalation includes, severity levels, and status that flows back.",
  summary:
    "Why issue trackers flood, separate paths for bugs and requests, what to include in an escalation, a triage step with severity levels, and how to keep support informed.",
  answer:
    "Put a triage step between the inbox and the issue tracker. Support records every bug report and request against one shared item with the affected customers attached, someone checks that it reproduces or merges it into an existing item, and only then does it become a single engineering issue linked back to every conversation. Engineers see one issue with a count of affected customers instead of twenty tickets, and support can see its status without asking.",
  sections: [
    {
      heading: "Why the issue tracker floods",
      body: [
        "The usual pattern goes like this. Support files an issue for every conversation that mentions a problem. Ten customers hit the same bug, so engineering gets ten issues, written ten different ways, several missing the steps to reproduce. Feature requests land in the same queue as bugs. Engineers start skimming, then ignoring, issues from support.",
        "Support notices nothing happens and stops filing. Instead, agents message engineers directly to ask about a customer's problem, which interrupts the people who could fix it and leaves no record. Customers get told someone is looking into it, and then nobody follows up, because nobody knows when the fix ships.",
        "The cause is not bad intentions on either side. There is no step between a customer's message and engineering's queue where duplicates get merged, reports get checked, and requests get separated from bugs.",
      ],
    },
    {
      heading: "Bugs and requests take different paths",
      body: [
        "The first rule is to split them. A bug means the product is not doing what it is supposed to do, and engineering decides how to fix it. A feature request means customers want it to do something new, and product decides whether to build it. Sending both down the same path wastes everyone's time.",
      ],
      table: {
        columns: ["Question", "Bug report", "Feature request"],
        rows: [
          [
            "Who decides what happens",
            "Engineering, once it reproduces",
            "Product, at the next review",
          ],
          [
            "Where it waits",
            "A triage queue, then the issue tracker",
            "The feedback board or request list",
          ],
          [
            "What reaches engineering",
            "One issue per confirmed bug",
            "A task, once the request is planned",
          ],
          [
            "What support tells the customer",
            "We have confirmed it and will update you when it is fixed",
            "We have logged it and will tell you what we decide",
          ],
          [
            "When it closes for the customer",
            "When the fix is released",
            "When it ships, or when you decide not to build it",
          ],
        ],
      },
    },
    {
      heading: "What a good escalation includes",
      body: [
        "An engineer should be able to start work from the escalation without opening the help desk. Agree on a short template and reject escalations that skip it.",
      ],
      items: [
        {
          name: "What happened, and what should have happened",
          body: "One sentence each. The difference between them is the bug.",
        },
        {
          name: "Steps to reproduce",
          body: "Numbered, from a clean start. If support could not reproduce it, say so and say what was tried.",
        },
        {
          name: "Where it happened",
          body: "Account or workspace, plan, browser or app version, and the time it happened, so engineers can find it in the logs.",
        },
        {
          name: "Who is affected",
          body: "The number of customers who reported it, with links to each conversation. This is what lets engineering judge how urgent it is.",
        },
        {
          name: "Evidence",
          body: "A screenshot, a recording, an error message, or a request ID. One good screenshot saves a round of questions.",
        },
        {
          name: "Workaround given",
          body: "What support told the customer to do in the meantime, so engineers know whether customers are blocked or merely annoyed.",
        },
      ],
    },
    {
      heading: "Set up a triage step",
      body: [
        "One person owns triage each day, on a rotation that includes someone who can read logs or reproduce problems in a test account. They check each new report against existing issues, merge duplicates by linking the new conversation to the existing item, try to reproduce new ones, and set a severity. Only confirmed, new bugs become new issues.",
        "Agree on severity levels with engineering, and what each one means for response time and for the customer. The levels below are an example to adapt, not a standard.",
      ],
      table: {
        columns: [
          "Severity",
          "Example",
          "Engineering response",
          "Customer update",
        ],
        rows: [
          [
            "Critical",
            "Outage, data loss, or nobody can sign in",
            "Immediately, as an incident",
            "Status page, plus every affected conversation",
          ],
          [
            "High",
            "A core feature is broken for some customers with no workaround",
            "Within days",
            "When it is fixed, and sooner if it takes longer than expected",
          ],
          [
            "Normal",
            "A bug with a workaround",
            "Prioritized with other work",
            "When the fix is released",
          ],
          [
            "Low",
            "Cosmetic issues, typos, rare edge cases",
            "When convenient",
            "When the fix is released, if they asked to hear",
          ],
        ],
      },
    },
    {
      heading: "Keep status flowing back to support",
      body: [
        "Link every escalated issue to the conversations behind it, in both directions. When the issue changes status, support should be able to see it from the conversation without asking anyone. When the fix ships, the list of conversations is the list of customers to tell.",
        "This is what makes the arrangement last. Support stops chasing engineers for updates, engineers stop being interrupted, and customers hear back. Without the link, support goes back to direct messages within a month.",
        "For critical problems, use the status page. One public update replaces dozens of individual replies, and it shows customers you know before they have to tell you.",
      ],
    },
    {
      heading: "Each team stays in its own tool",
      body: [
        "Do not make engineers work in the help desk or agents work in the issue tracker. Each team should stay where it is effective, with the link carrying the information between them. Engineers see an issue with a customer count and a summary. Agents see the status of the issue on the conversation.",
        "Give support read access to the issue tracker, so agents can check status and avoid filing duplicates. Keep write access for triage, so issues are created in one consistent format.",
        "Put the summary at the top of each issue and keep it current: the problem, the number of affected customers, the severity, and the workaround. Engineers should not have to read thirty linked conversations to understand it.",
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Kaneo has the support inbox and project boards in the same product, so a conversation and the task that fixes it are linked records, not copies. You can link conversations and requests to tasks on every plan, and a task shows the requests behind it and the customers who asked.",
        "Project boards sync both ways with GitHub, GitLab and Gitea issues on every plan, so engineers can stay in their repository. Growth adds integrations with Jira and Linear, and Kaneo can import from Jira, Linear, Trello, Plane and PLANKA. GitHub issues can also arrive in the inbox as conversations, and notifications can go to Slack, Microsoft Teams, Discord, Mattermost or Telegram.",
        "For incidents, the status page shows current status, incidents and planned maintenance, and customers can subscribe to updates. When work ships, a release drafted through the REST API closes linked open tickets with a note and tells each customer who asked, once.",
      ],
    },
  ],
  faq: [
    {
      question: "Should support have access to the issue tracker?",
      answer:
        "Read access, yes, so agents can check status and search for existing issues before escalating. Creating issues works better through one triage owner, so the tracker stays consistent.",
    },
    {
      question: "Who decides how severe a bug is?",
      answer:
        "Triage proposes a severity using levels agreed with engineering, and engineering can change it. Agreeing on the levels in advance avoids most arguments about individual bugs.",
    },
    {
      question: "How do we stop duplicate issues?",
      answer:
        "Have one person triage new reports, search existing issues before filing, and link each new conversation to the existing issue instead of opening another. The count of linked conversations then shows how many customers are affected.",
    },
    {
      question: "What if engineering says it is not a bug?",
      answer:
        "Then it is a feature request or a documentation gap. Move it to the request list or write the help article, and tell the customer which it is.",
    },
    {
      question: "Should every customer report get its own issue?",
      answer:
        "No. One issue per problem, with every customer report linked to it. Engineers need one place to work. Support needs every conversation attached so it can tell each customer when the fix ships.",
    },
  ],
  related: [
    { label: "Projects", href: "/product/projects" },
    { label: "Shared inbox", href: "/product/inbox" },
    { label: "Status page", href: "/product/status" },
    {
      label: "Kanban board with two-way GitHub issue sync",
      href: "/guides/github-issues-kanban-board",
    },
    { label: "Integrations", href: "/integrations" },
  ],
  updatedOn: "2026-12-01",
};
