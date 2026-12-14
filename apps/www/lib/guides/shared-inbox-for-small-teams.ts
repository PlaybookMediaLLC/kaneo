import type { Guide } from "./types";

export const sharedInboxForSmallTeams: Guide = {
  slug: "shared-inbox-for-small-teams",
  question: "What is the best shared inbox for a small team?",
  title: "Shared Inbox Software for Small Teams (2026)",
  description:
    "When a shared email login stops working, what a shared inbox must do, and how Google Groups, Help Scout, Front, Missive, FreeScout and Kaneo compare.",
  summary:
    "Signs you have outgrown a shared login, what a shared inbox needs, seven options compared, and how to set one up in a week.",
  answer:
    "If you already use Google Workspace and get a few dozen support emails a day, start with a Google Groups collaborative inbox. It handles assignment and resolution at no extra cost. Once you need chat, a help center, or reporting, move to a support tool. Help Scout and Front are the polished hosted choices, Missive suits teams that mix support with everyday email, FreeScout is the one to run on your own server, and Kaneo puts the inbox, help center, AI agent, and feedback boards on flat plans from $10 a month, with AI replies included.",
  sections: [
    {
      heading: "Signs you have outgrown a shared login",
      body: [
        "Two people answer the same email, sometimes with different answers. Emails sit for a day because everyone assumes someone else has it. Nobody can say how long customers wait for a reply. Replies go out from personal addresses, so the thread breaks when that person is on holiday. And the support mailbox password lives in a chat message.",
        "Any one of these is a reason to move. A shared inbox fixes them by giving every conversation one owner and one place to talk about it.",
      ],
    },
    {
      heading: "What a shared inbox needs to do",
      items: [
        {
          name: "One owner per conversation",
          body: "Assignment, and a view of everything unassigned. Ownership is the whole point. If a tool cannot show you what nobody owns, it is a shared mailbox with a nicer skin.",
        },
        {
          name: "Internal notes",
          body: "A way to ask a colleague about a conversation inside it, so context does not end up in a separate chat thread nobody can find later.",
        },
        {
          name: "Collision warnings",
          body: "A notice when someone else is viewing or replying to the same conversation. It stops double replies better than any process does.",
        },
        {
          name: "Views and tags",
          body: "Saved views such as mine, unassigned, and open, plus a short list of tags so you can see what people write in about.",
        },
        {
          name: "Saved replies",
          body: "Templates for the questions you answer every week. Edit them before sending; customers can tell a pasted reply.",
        },
        {
          name: "Basic reporting",
          body: "First response time, time to resolution, and open volume. You do not need dashboards on day one, but you need the data from day one.",
        },
      ],
    },
    {
      heading: "Options compared",
      table: {
        columns: ["Tool", "Hosting", "Starting price, as listed", "Good fit"],
        rows: [
          [
            "Google Groups collaborative inbox",
            "Google",
            "No extra cost if Groups is on for your account",
            "Low volume, email only",
          ],
          [
            "Help Scout",
            "Cloud",
            "Free for 5 users and 1 inbox; Standard $25/user/month billed annually",
            "Email-first support with a docs site",
          ],
          [
            "Front",
            "Cloud",
            "Starter $25/seat/month billed annually, up to 10 seats",
            "Shared email across support and operations",
          ],
          [
            "Missive",
            "Cloud",
            "Starter $14/user/month billed annually, up to 5 users",
            "Teams mixing shared and personal email",
          ],
          [
            "FreeScout",
            "Self-hosted",
            "Free core, paid modules",
            "Email help desk on a tight budget",
          ],
          [
            "Chatwoot",
            "Cloud or self-hosted",
            "Free cloud tier for 2 agents, live chat only",
            "Chat and messaging apps",
          ],
          [
            "Kaneo",
            "Cloud, or a dedicated Enterprise instance",
            "Starter $10/month for 2 members ($8 billed yearly); Growth $40/month, unlimited members",
            "Inbox plus help center, AI and feedback",
          ],
        ],
      },
    },
    {
      heading: "Notes on each",
      items: [
        {
          name: "Google Groups collaborative inbox",
          body: "Members can assign conversations, mark them complete, no action needed, or duplicate, and filter by unresolved, according to Google's help pages. It is email only and covers ownership and resolution, not much more. A good first step that you will outgrow.",
        },
        {
          name: "Help Scout",
          href: "/help-scout-alternative",
          body: "A clean email-first help desk. The free plan covers 5 users, 1 inbox, and 1 docs site. Standard adds multiple inboxes, live chat, SMS, WhatsApp, Instagram, and Messenger at $25 per user a month billed annually.",
        },
        {
          name: "Front",
          body: "A shared inbox for teams that run a lot of email through it. Starter is $25 per seat a month billed annually and caps at 10 seats. AI is extra: Copilot is a $20 per seat add-on on Starter, and Autopilot is billed per conversation.",
        },
        {
          name: "Missive",
          body: "Mixes personal and team email in one app, with team inboxes, assignment, internal threads, and drafting together. There is no free plan, but there is a 30-day trial without a card.",
        },
        {
          name: "FreeScout and Chatwoot",
          href: "/chatwoot-alternative",
          body: "The open-source options. FreeScout is a PHP help desk you can run on cheap hosting, with extras sold as modules. Chatwoot leans toward chat and messaging apps, and its free cloud tier is limited to two agents and live chat.",
        },
        {
          name: "Kaneo",
          href: "/product/inbox",
          body: "A hosted support suite whose inbox has views for mine, unassigned, open, and queue, plus assignment, teams, tags, private notes, collision warnings, office hours, macros, SLA policies, and visual DAG automation workflows (available in both the Admin UI and REST API). Email goes out from your own sending domain, and the same inbox unifies the messenger widget, customer portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack, and GitHub issues. Plans start at $10 a month for two members, with AI replies included (or unlimited BYOK on OpenAI, Anthropic, or OpenRouter), and come with a 14-day free trial and no credit card.",
        },
      ],
    },
    {
      heading: "Setting it up in a week",
      body: [
        "Route your support address into the new tool on the first day, and keep a forward from the old mailbox running for a month so nothing gets lost.",
        "Agree on one ownership rule. The simplest: whoever replies first owns the conversation until it is closed, and one person checks the unassigned view each morning and each afternoon.",
        "Start with no more than eight tags, such as billing, bug, how-to, feature request, and account. Add a tag only when someone needs it for a report.",
        "Write five saved replies for the questions you answer every week. Then set a reply target the team can meet, publish it, and set office hours so customers know when to expect an answer.",
      ],
    },
    {
      heading: "Mistakes to avoid",
      body: [
        "Everyone watching everything. If all five people see every new email, nobody owns it. Use the unassigned view and a triage rota instead.",
        "Leaving feature requests in the inbox. A closed conversation is where a request goes to be forgotten. Log it on a feedback board with the customer attached, so you can tell them when it ships.",
        "Replying from personal addresses. Every reply should go out from the shared address, so the next person can pick up the thread.",
      ],
    },
    {
      heading: "How to measure it",
      body: [
        "Track the median first response time in business hours, the median time to resolution, and the number of unassigned conversations at the end of each day. Medians are better than averages here, because one conversation left open over a holiday drags an average far off.",
        "Once a month, count conversations by tag. The top three tags tell you which help center articles to write next and which product problems cost you the most time.",
      ],
    },
  ],
  faq: [
    {
      question: "Is a Google Groups collaborative inbox enough?",
      answer:
        "For a small team on email only, often yes. It covers assignment and resolution. Most teams move on once they need chat, a help center, saved replies, or reporting.",
    },
    {
      question:
        "What is the difference between a shared inbox and a help desk?",
      answer:
        "A shared inbox gives a team one place to answer email with ownership and notes. A help desk adds tickets, SLAs, a help center, chat, and reporting. Most help desks include a shared inbox, so the question is how much of the rest you need now.",
    },
    {
      question: "How many people does it take to need a shared inbox?",
      answer:
        "Two. As soon as more than one person answers the same address, you need a way to show who owns each conversation.",
    },
    {
      question: "Can a shared inbox handle chat as well as email?",
      answer:
        "Many can. Help Scout Standard includes live chat. Chatwoot is built around chat. Kaneo's inbox unifies the messenger widget, email, Voice AI, WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, the customer portal, GitHub issues, and a Slack agent in one place.",
    },
  ],
  related: [
    { label: "Kaneo vs Help Scout", href: "/help-scout-alternative" },
    { label: "Shared inbox", href: "/product/inbox" },
    {
      label: "Set up an AI support agent on your own docs",
      href: "/guides/ai-support-agent-on-your-own-docs",
    },
    {
      label: "How to set up a help center",
      href: "/guides/how-to-set-up-a-help-center",
    },
    { label: "Pricing", href: "/pricing" },
  ],
  updatedOn: "2026-12-01",
};
