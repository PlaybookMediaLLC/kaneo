// Product pages (/product/[slug]) and the /features index.
// `capabilities` have a screen in the web app or widget; `api` ones exist only as REST endpoints.
// Check apps/web/src/quills/pages before moving anything from `api` to `capabilities`.
// A row's `visual` names the vignette that shows it; give every row of a page one or none.
import type { Visual as Vignette } from "./vignettes";

export type Visual =
  | "inbox"
  | "assistant"
  | "help"
  | "roadmap"
  | "status"
  | "changelog"
  | "projects";

/** Icon names for product page sections and cards; components/landing/product-icons.tsx draws them. */
export type ProductIcon =
  | "inbox"
  | "users"
  | "eye"
  | "ticket"
  | "mail"
  | "github"
  | "message"
  | "bot"
  | "book"
  | "globe"
  | "search"
  | "activity"
  | "bell"
  | "lightbulb"
  | "vote"
  | "merge"
  | "map"
  | "megaphone"
  | "kanban"
  | "clock"
  | "link"
  | "palette"
  | "code"
  | "shield"
  | "sparkles"
  | "languages"
  | "tag"
  | "filter"
  | "chart"
  | "zap"
  | "calendar"
  | "file"
  | "lock"
  | "plug"
  | "smile"
  | "list"
  | "workflow"
  | "user-check"
  | "alert"
  | "wrench";

/** Real product screenshots a section can show (keys of lib/screenshots.ts). */
export type ProductShot =
  | "list"
  | "inbox"
  | "assistant"
  | "helpCenter"
  | "feedback"
  | "status"
  | "changelog"
  | "board";

/** A section's picture: one of the vignettes, or a real screenshot (its focus crop if none given). */
export type SectionVisual =
  | { vignette: Vignette }
  | { shot: ProductShot; crop?: { x: number; y: number; zoom: number } };

/** One alternating feature section on a product page, as on Chatwoot's and Chatbase's. */
export type ProductSection = {
  /** Anchor for the jump strip, kebab-case. */
  id: string;
  /** One to three words for the chip above the heading and in the jump strip. */
  label: string;
  icon: ProductIcon;
  title: string;
  /** One or two sentences. */
  body: string;
  /** Three to five points, each a bold lead-in and the rest of the sentence. */
  points: { lead: string; text: string }[];
  visual: SectionVisual;
};

export type ProductPage = {
  slug: string;
  name: string;
  title: string;
  description: string;
  metaDescription: string;
  visual: Visual;
  rows: { title: string; body: string; visual?: Vignette }[];
  /**
   * "How it works": two or three paragraphs of plain prose that explain how the product works,
   * in the manner of Polar's product pages. Wrap a key term in **double asterisks** to set it in
   * the foreground color.
   */
  story?: string[];
  /** Heading over the numbered selector of sections, e.g. "Six parts of one queue". */
  overview?: { title: string; subtitle: string };
  /** Alternating sections, four to six; the page falls back to `rows` until they exist. */
  sections?: ProductSection[];
  /** "Everything included" cards: six or nine, each a short title and one line. */
  included?: { icon: ProductIcon; title: string; body: string }[];
  /** "Get started" steps: exactly three. */
  steps?: { title: string; body: string }[];
  capabilities: string[];
  api: string[];
  faq: { question: string; answer: string }[];
};

export const productPages: ProductPage[] = [
  {
    slug: "inbox",
    name: "Inbox",
    title: "A shared inbox your whole team can work from",
    description:
      "Website chat, email, the customer portal and GitHub issues arrive in one queue with clear ownership.",
    metaDescription:
      "Shared support inbox for chat, email, portal and GitHub issues, with views, presence, AI summaries and tickets.",
    visual: "inbox",
    rows: [
      {
        title: "Views that match how you work",
        body: "Mine, unassigned, open and queue views, so everyone knows what to pick up next.",
      },
      {
        title: "No two people answering the same customer",
        body: "See who is viewing and replying, and get a warning before an internal note goes to a customer.",
      },
      {
        title: "Tickets for follow-through",
        body: "Customers open tickets from the portal, and your team tracks them in one list.",
      },
    ],
    story: [
      "A message from the widget or the customer portal, an email to your inbox address and a new issue on a connected GitHub repository each become a **conversation** in one queue. Later emails in the thread and new issue comments are added to the same conversation instead of starting another. Each support team assigns new conversations by hand, by round robin or balanced across its teammates, and a customer who writes in the widget or portal outside office hours, or while no teammate is online, gets your away reply if you turned one on.",
      "A teammate who opens the conversation sees how many others are viewing it and whether one of them is already replying. Beside the thread are the customer's company, plan and MRR, their earlier conversations and an AI summary a teammate can make in one click and refresh later. A **private note** never reaches the customer, and the composer asks before sending a reply that reads like a note or mentions a teammate. Replies can also be held for 5 to 30 seconds so a mistake can be pulled back.",
      "Replies go back on the channel the conversation came from, so an email answer stays in its thread and a GitHub answer posts as an issue comment. When the work needs follow-through, the teammate opens a **ticket** that shares the conversation's thread, and the customer follows it from the portal or the widget. Once the fix is in, the teammate offers it as a solution, and the customer's confirmation closes the conversation as resolved. A conversation waiting on the customer can be snoozed instead, and their next message wakes it.",
    ],
    overview: {
      title: "Six parts of one queue",
      subtitle: "from first message to resolved conversation",
    },
    sections: [
      {
        id: "views",
        label: "Views",
        icon: "inbox",
        title: "One queue with clear ownership",
        body: "Chat, email, portal and GitHub conversations land in one list. Views and filters show each teammate what to pick up next.",
        points: [
          {
            lead: "Built-in views",
            text: "Mine, Unassigned, Open, Queue and All",
          },
          {
            lead: "Saved views",
            text: "save the filters you use as a named view",
          },
          {
            lead: "Filters",
            text: "unread, snoozed, resolved, archived and spam",
          },
          {
            lead: "Triage in place",
            text: "assign, set a team, priority and tags, snooze or resolve",
          },
        ],
        visual: { shot: "inbox" },
      },
      {
        id: "email",
        label: "Email",
        icon: "mail",
        title: "Email that threads with everything else",
        body: "Email sent to your inbox address becomes a conversation, and replies go out in the same thread. Send from your own domain once its DNS records check out.",
        points: [
          {
            lead: "Inbox address",
            text: "each email to it opens or continues a conversation",
          },
          {
            lead: "Your own domain",
            text: "add sending addresses and the DNS records the settings page shows",
          },
          {
            lead: "Sender check",
            text: "accept only email that passes its domain's sender checks",
          },
          {
            lead: "Forwarded mail",
            text: "the original sender is found, or you set one before replying",
          },
          {
            lead: "Email log",
            text: "recent sent and received email in one list",
          },
        ],
        visual: { vignette: "email-thread" },
      },
      {
        id: "github",
        label: "GitHub",
        icon: "github",
        title: "GitHub issues next to your chats",
        body: "Issues and comments from a connected repository arrive as conversations. Your replies post back to the issue as comments.",
        points: [
          {
            lead: "One queue",
            text: "issues sit in the same views as chat and email",
          },
          {
            lead: "Replies sync back",
            text: "an answer in the inbox becomes an issue comment",
          },
          {
            lead: "Same tools",
            text: "assign, tag, add notes and link requests as with any conversation",
          },
        ],
        visual: { vignette: "github-issue" },
      },
      {
        id: "collision",
        label: "Collision",
        icon: "eye",
        title: "No two people answering the same customer",
        body: "See who else has a conversation open and who is typing. The composer checks with you before a note goes to a customer.",
        points: [
          {
            lead: "Presence",
            text: "see how many teammates are viewing a conversation",
          },
          {
            lead: "Reply warning",
            text: "know when a teammate is already replying",
          },
          {
            lead: "Note guardrail",
            text: "get asked before sending a reply that reads like an internal note or mentions a teammate",
          },
          {
            lead: "Undo send",
            text: "hold replies for 5 to 30 seconds so a mistake can be pulled back",
          },
        ],
        visual: { vignette: "reply-guardrail" },
      },
      {
        id: "context",
        label: "Context",
        icon: "sparkles",
        title: "Context for whoever picks it up",
        body: "An AI summary and the customer's details sit beside every thread. Private notes stay with the team.",
        points: [
          {
            lead: "AI summary",
            text: "summarize a long thread in one click and refresh it later",
          },
          {
            lead: "Customer panel",
            text: "company, plan, MRR, country, segments and tags",
          },
          {
            lead: "History",
            text: "previous conversations and the customer's requests, votes and comments",
          },
          {
            lead: "Private notes",
            text: "team-only notes that are never sent to the customer",
          },
        ],
        visual: { vignette: "assistant-summary" },
      },
      {
        id: "tickets",
        label: "Tickets",
        icon: "ticket",
        title: "Tickets and requests from any conversation",
        body: "Open a ticket that shares the conversation's thread, or record what the customer asked for as a feedback request with their vote.",
        points: [
          {
            lead: "Ticket list",
            text: "types, statuses, priorities and watchers in one place",
          },
          {
            lead: "Portal and widget",
            text: "customers open tickets and follow them from either one",
          },
          {
            lead: "Requests with votes",
            text: "create or link a feedback request and add the customer's vote",
          },
          {
            lead: "Offer a solution",
            text: "ask the customer to confirm the fix solved their issue",
          },
        ],
        visual: { vignette: "loop-conversation" },
      },
    ],
    included: [
      {
        icon: "inbox",
        title: "Shared views",
        body: "Mine, Unassigned, Open, Queue and All, plus views you save.",
      },
      {
        icon: "workflow",
        title: "Assignment rules",
        body: "Manual, round robin or balanced assignment for each support team.",
      },
      {
        icon: "clock",
        title: "Office hours",
        body: "Opening times, away replies and a default SLA policy for new conversations.",
      },
      {
        icon: "mail",
        title: "Email channel",
        body: "An inbox address, forwarded copies and sending addresses on your domain.",
      },
      {
        icon: "github",
        title: "GitHub issues",
        body: "Issues and comments as conversations, with replies posted back.",
      },
      {
        icon: "eye",
        title: "Collision warnings",
        body: "Presence, typing and a warning when a teammate is already replying.",
      },
      {
        icon: "ticket",
        title: "Tickets",
        body: "A ticket list with types, priorities, watchers and an activity log.",
      },
      {
        icon: "tag",
        title: "Topics and tags",
        body: "Sort conversations by subject and see how many are open per topic.",
      },
      {
        icon: "shield",
        title: "Spam controls",
        body: "A spam filter, an AI spam check, trusted senders and IP blocks.",
      },
    ],
    steps: [
      {
        title: "Connect your channels",
        body: "Add the widget to your site and send your support email to the inbox address in Settings › Conversations › Email.",
      },
      {
        title: "Set up your team",
        body: "Invite teammates, then choose how each support team assigns new conversations in Settings › Conversations › Operators.",
      },
      {
        title: "Set your hours",
        body: "Turn on office hours and an away reply in Settings › Conversations › General, then work from the Unassigned and Queue views.",
      },
    ],
    capabilities: [
      "Inbox views",
      "Presence and reply warnings",
      "Private notes",
      "AI conversation summaries",
      "Ticket list",
      "Conversation topics",
      "Email channel setup",
      "Moderation settings",
      "Operator settings",
    ],
    api: [
      "Macros",
      "Bulk actions",
      "Merge conversations",
      "Ticket types and fields",
      "SLA policies",
      "Scheduled send",
    ],
    faq: [
      {
        question: "Which channels land in the inbox?",
        answer:
          "The messenger widget (web + 4 native mobile SDKs), email, the customer portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack, and GitHub issues. Custom sources can also integrate through the REST API.",
      },
      {
        question: "Do customers see private notes?",
        answer:
          "No. Private notes are only visible to teammates, and the app warns you if a reply looks like it was meant as a note.",
      },
      {
        question: "Are macros, SLA policies, and workflows available?",
        answer:
          "Yes — macros, SLA policies, and visual DAG automation workflows are available in both the Teammate Admin UI and the REST API.",
      },
      {
        question: "How are new conversations assigned?",
        answer:
          "Each support team assigns them manually, by round robin or balanced across its teammates. You can also give each new conversation to a teammate who is online.",
      },
      {
        question: "Can I send email from my own domain?",
        answer:
          "Yes. Add a sending address on your domain and the DNS records the settings page shows. Your own sending domain with DKIM is included from Growth.",
      },
      {
        question: "Do you charge per seat?",
        answer:
          "No. Starter includes two members, and each extra member is $4 a month. Growth, Business and Enterprise include unlimited members.",
      },
    ],
  },
  {
    slug: "ai",
    name: "AI assistant",
    title: "An assistant that answers from your content and hands off cleanly",
    description:
      "It answers new widget conversations, passes the hard ones to your team, and learns from what it couldn't answer.",
    metaDescription:
      "AI assistant for customer support: answers widget conversations from your content, hands off with a note, flags knowledge gaps and spots feedback.",
    visual: "assistant",
    rows: [
      {
        title: "Grounded in your content",
        body: "Choose its sources: help center articles, feedback posts, changelog entries, your status page and documents uploaded through the API.",
        visual: "assistant-sources",
      },
      {
        title: "Answers, then hands off",
        body: "It replies in the assistant's name and voice. When it can't help, it hands over with a private note.",
        visual: "assistant-handoff",
      },
      {
        title: "Gets better from its gaps",
        body: "Questions it couldn't answer wait for review. Answer once, approve, and it knows next time.",
        visual: "knowledge-gaps",
      },
    ],
    story: [
      "When a customer starts a new conversation in the widget, the assistant replies first, under the name, tone and answer length you set. It answers only from the **knowledge sources** you turn on, such as help center articles, feedback posts, changelog entries, your status page and documents added through the API, along with your product description and extra instructions. It can also offer to submit a feedback request on the customer's behalf.",
      "The assistant steps back as soon as the customer asks for a person, and it hands off when its sources don't answer the question. Either way, the conversation goes to your team with a **private note** that sums up what the customer needs, so the teammate who picks it up doesn't have to ask again. The question it couldn't answer goes to the knowledge review list.",
      "In that list, unanswered questions are grouped into **knowledge gaps**, each with a count of the conversations that asked it. A teammate answers a few follow-up questions or picks a suggested answer, the AI writes a draft, and the teammate edits it and approves it as a **snippet**. The snippet can be kept for teammates and the copilot, or given to the customer-facing assistant as well, which then answers that question next time.",
    ],
    overview: {
      title: "Six jobs for one assistant",
      subtitle: "from first reply to approved snippet",
    },
    sections: [
      {
        id: "answers",
        label: "Answers",
        icon: "bot",
        title: "Answers new widget conversations",
        body: "When a customer writes in the widget, the assistant replies first, in its own name. The widget's help search answers questions too and cites the articles it used.",
        points: [
          {
            lead: "First reply",
            text: "it answers new messenger conversations from its knowledge",
          },
          {
            lead: "Cited answers",
            text: "help search answers use only published articles and public snippets",
          },
          {
            lead: "Feedback offers",
            text: "it can offer to submit a feedback request for the customer",
          },
        ],
        visual: { vignette: "assistant-answer" },
      },
      {
        id: "knowledge",
        label: "Knowledge",
        icon: "book",
        title: "Answers from the sources you choose",
        body: "Turn each source on or off and tell it about your product. Its name, tone and answer length are set on the same page.",
        points: [
          {
            lead: "Your content",
            text: "help center articles, feedback posts, changelog entries and the status page",
          },
          {
            lead: "Documents and web pages",
            text: "add text, Markdown, PDFs and public pages through the API",
          },
          {
            lead: "About your product",
            text: "a short description it keeps in mind",
          },
          {
            lead: "Name and tone",
            text: "formal, balanced or friendly, with short, balanced or detailed answers",
          },
          {
            lead: "Extra instructions",
            text: "rules such as linking the status page when a service is down",
          },
        ],
        visual: { vignette: "help-knowledge" },
      },
      {
        id: "handoff",
        label: "Handoff",
        icon: "user-check",
        title: "Hands off to your team with a note",
        body: "When it can't answer, it passes the conversation to your team and leaves a private note, so nobody has to ask the customer again.",
        points: [
          {
            lead: "Private note",
            text: "a summary of what the customer needs, for the team only",
          },
          {
            lead: "Ask for a person",
            text: "customers can ask for the team, and the assistant steps back at once",
          },
          {
            lead: "Gap recorded",
            text: "the unanswered question goes to the knowledge review list",
          },
        ],
        visual: { vignette: "assistant-handoff" },
      },
      {
        id: "gaps",
        label: "Knowledge gaps",
        icon: "lightbulb",
        title: "Learns from the questions it missed",
        body: "Questions it couldn't answer are grouped and counted. A teammate answers a few questions, the AI writes a draft, and you approve it.",
        points: [
          {
            lead: "Counted gaps",
            text: "each question shows how many conversations asked it",
          },
          {
            lead: "Guided answers",
            text: "answer its follow-up questions or pick a suggested answer",
          },
          {
            lead: "Draft to approve",
            text: "edit the draft, then approve it as a snippet",
          },
          {
            lead: "Who can use it",
            text: "teammates and the copilot only, or the customer-facing assistant too",
          },
          {
            lead: "Teammate answers",
            text: "it also suggests knowledge from replies your team already wrote",
          },
        ],
        visual: { vignette: "knowledge-gaps" },
      },
      {
        id: "autopilot",
        label: "Autopilot",
        icon: "zap",
        title: "Finds feature requests in support conversations",
        body: "Autopilot reads conversations and tickets for requests. Each one either matches an existing post or starts a new one.",
        points: [
          {
            lead: "Matches",
            text: "add the customer's vote to the matching post in one click",
          },
          {
            lead: "New requests",
            text: "accept a request as a new post on the board you pick",
          },
          {
            lead: "Your call",
            text: "dismiss what isn't a request, and restore it later if needed",
          },
        ],
        visual: { shot: "assistant" },
      },
      {
        id: "summaries",
        label: "Summaries",
        icon: "sparkles",
        title: "Summaries for the teammate who picks it up",
        body: "One click summarizes a conversation, a ticket or a feedback request, so the next person starts with the main points.",
        points: [
          {
            lead: "Conversations",
            text: "the summary sits beside the thread and can be refreshed",
          },
          {
            lead: "Tickets",
            text: "summarize a ticket and get suggested values for its fields",
          },
          {
            lead: "Feedback requests",
            text: "summarize a request and its newest comments",
          },
        ],
        visual: { vignette: "assistant-summary" },
      },
    ],
    included: [
      {
        icon: "bot",
        title: "Widget answers",
        body: "Replies to new messenger conversations from your knowledge.",
      },
      {
        icon: "book",
        title: "Knowledge sources",
        body: "Help center, feedback posts, changelog, status page and documents.",
      },
      {
        icon: "smile",
        title: "Name and voice",
        body: "Name, tone, answer length, a product description and extra instructions.",
      },
      {
        icon: "user-check",
        title: "Handoff",
        body: "Passes the conversation to your team with a private note.",
      },
      {
        icon: "lightbulb",
        title: "Knowledge gaps",
        body: "Unanswered questions turned into drafts your team approves.",
      },
      {
        icon: "zap",
        title: "Autopilot",
        body: "Feature requests found in conversations and tickets, matched to posts.",
      },
      {
        icon: "sparkles",
        title: "Summaries",
        body: "AI summaries of conversations, tickets and feedback requests.",
      },
      {
        icon: "message",
        title: "Copilot",
        body: "Ask about a conversation or ticket and approve what it proposes in the Admin UI or REST API.",
      },
      {
        icon: "shield",
        title: "Guardrails and budgets",
        body: "Guardrails, protected terms, BYOK keys, and spending caps, managed in the Admin UI or REST API.",
      },
    ],
    steps: [
      {
        title: "Turn it on",
        body: "In Settings › Conversations › AI, switch on Answer customers and give the assistant a name and a tone.",
      },
      {
        title: "Choose its knowledge",
        body: "Turn on the sources it should read, describe your product and add any extra instructions.",
      },
      {
        title: "Review what it learns",
        body: "Answer the questions under Knowledge and approve the drafts. Check Autopilot for the requests it found.",
      },
    ],
    capabilities: [
      "Knowledge sources",
      "Assistant name and voice",
      "Answer length",
      "Extra instructions",
      "Handoff with a private note",
      "Knowledge gaps to review",
      "Feedback spotted in conversations",
    ],
    api: [
      "Copilot questions about workspace data",
      "Document upload",
      "Workspace AI provider keys",
      "Guardrails and protected terms",
      "Action approvals",
      "AI spending budgets",
      "Usage analytics",
      "Website sources",
      "Connectors",
    ],
    faq: [
      {
        question: "Which AI model does it use?",
        answer:
          "Every plan includes AI replies. You can also connect your own OpenAI, Anthropic, or OpenRouter key in the Admin UI or through the REST API; replies on your key are unlimited, and keys never leave the server.",
      },
      {
        question: "What happens when it can't answer?",
        answer:
          "It hands the conversation to your team with a private note, and the question shows up in the knowledge review list.",
      },
      {
        question: "Can I cap AI spending?",
        answer:
          "Yes, with daily and monthly budgets configured in the Teammate Admin UI or through the REST API.",
      },
      {
        question: "What does it answer from?",
        answer:
          "From the sources you turn on: help center articles, feedback posts, changelog entries, your status page and documents. Documents, PDFs and web pages are added through the REST API.",
      },
      {
        question: "Which plans include it?",
        answer:
          "Every plan answers in the widget, hands off with a note and learns from your help center, feedback, changelog and status page. Documents, knowledge gaps, summaries, the copilot and Autopilot are included from Growth. Action approvals, budgets and AI analytics are included from Business.",
      },
      {
        question: "How many AI replies are included?",
        answer:
          "Starter includes 1,000 a month, Growth 5,000 and Business 20,000. Extra replies are $10 per 1,000, and replies on your own OpenAI or Anthropic key aren't counted.",
      },
    ],
  },
  {
    slug: "help-center",
    name: "Help center",
    title: "A help center customers can find their own answers in",
    description:
      "A public knowledge base on your own domain, in every language you publish.",
    metaDescription:
      "Public help center with collections, a page per locale, redirects, custom domain and article suggestions, authored in the Admin UI and REST API.",
    visual: "help",
    rows: [
      {
        title: "Organised for browsing",
        body: "Collections and a page per locale, so customers read in their own language.",
        visual: "help-languages",
      },
      {
        title: "Looks like your site",
        body: "Custom domain, branding and languages, set from your workspace settings.",
        visual: "help-domain",
      },
      {
        title: "Answers before anyone asks",
        body: "Relevant articles appear as customers type, and the assistant answers from them.",
        visual: "help-suggestions",
      },
    ],
    story: [
      "Articles are written and published in the workspace Help Center editor — or synced programmatically via the REST API and CLI — and filed into **collections**, which nest up to three levels deep. A published article appears in its collection and in search, and the home page lists a few popular ones. Each language you add in Settings › Languages gets its own homepage title, description and search placeholder, and customers switch language to read the translations you saved.",
      "The help center can run on an address like help.example.com. You add the domain and its **TXT record**, and the domain goes live when the check passes. Pages carry your brand name, logo, primary color and the light, dark or dynamic theme you pick, and a sitemap is on by default so search engines find each article. A custom domain is included from Growth.",
      "Articles also reach customers before they write to you. Matching articles show under the form while someone writes a post on your portal, and the widget lets them search and read articles without leaving your product, with answers that cite the articles they came from. When help center articles are turned on as a **knowledge source**, the assistant uses them in widget conversations and leaves out articles limited to a segment. Every article ends by asking whether it answered the question, and a “No” lets the customer say what was missing.",
    ],
    overview: {
      title: "Five ways articles reach customers",
      subtitle: "from collection to cited answer",
    },
    sections: [
      {
        id: "browse",
        label: "Browse",
        icon: "book",
        title: "Collections customers can browse and search",
        body: "Articles sit in collections that customers can browse or search.",
        points: [
          {
            lead: "Collections",
            text: "group articles in collections nested up to three levels",
          },
          {
            lead: "Search",
            text: "customers search every published article",
          },
          {
            lead: "Popular articles",
            text: "a short list of popular articles on the home page",
          },
          {
            lead: "Article feedback",
            text: "every article asks whether it answered the question",
          },
        ],
        visual: { shot: "helpCenter" },
      },
      {
        id: "languages",
        label: "Languages",
        icon: "languages",
        title: "A page for every language you publish",
        body: "Add languages in settings, each with its own homepage text. Customers switch language and read the articles you translated.",
        points: [
          {
            lead: "Default language",
            text: "choose which language the help center shows first",
          },
          {
            lead: "Homepage text",
            text: "a title, description and search placeholder per language",
          },
          {
            lead: "Translations",
            text: "article and collection translations are saved through the API",
          },
          {
            lead: "AI drafts",
            text: "publishing can write draft translations into your other languages, set up through the API",
          },
        ],
        visual: { vignette: "help-languages" },
      },
      {
        id: "domain",
        label: "Your domain",
        icon: "globe",
        title: "On your domain, with your brand",
        body: "Serve the help center from an address like help.example.com, with your logo and colors.",
        points: [
          {
            lead: "Custom domain",
            text: "add the domain and its TXT record, and it goes live when the check passes",
          },
          {
            lead: "Branding",
            text: "brand name, logo, primary color and a light, dark or dynamic theme",
          },
          {
            lead: "No badge",
            text: "hide the “Powered by” badge, included from Growth",
          },
          {
            lead: "Search engines",
            text: "a sitemap is on by default, and SEO text is set through the API",
          },
        ],
        visual: { vignette: "help-domain" },
      },
      {
        id: "suggestions",
        label: "Suggestions",
        icon: "search",
        title: "Answers while customers type",
        body: "Relevant articles appear while a customer writes a post on your portal, before it reaches your team.",
        points: [
          {
            lead: "Portal forms",
            text: "matching articles show under the post being written",
          },
          {
            lead: "Widget search",
            text: "customers search articles without leaving your product",
          },
          {
            lead: "AI answers",
            text: "the widget can answer a question from your articles and cite them",
          },
          {
            lead: "Still need help",
            text: "every article ends with links to feedback and support",
          },
        ],
        visual: { vignette: "help-suggestions" },
      },
      {
        id: "assistant",
        label: "AI knowledge",
        icon: "bot",
        title: "The assistant answers from your articles",
        body: "Turn on help center articles as a knowledge source, and the assistant uses them in widget conversations.",
        points: [
          {
            lead: "One switch",
            text: "help center articles are a source in Settings › Conversations › AI",
          },
          {
            lead: "Segment gating",
            text: "articles limited to a segment stay out of public answers",
          },
          {
            lead: "Gaps to fill",
            text: "questions the assistant couldn't answer show what to write next",
          },
        ],
        visual: { vignette: "help-knowledge" },
      },
    ],
    included: [
      {
        icon: "book",
        title: "Collections",
        body: "Nested collections, with articles in the order you choose.",
      },
      {
        icon: "search",
        title: "Search",
        body: "Customers search every published article from the help center.",
      },
      {
        icon: "languages",
        title: "Pages per language",
        body: "A homepage and article pages for each language you add.",
      },
      {
        icon: "globe",
        title: "Custom domain",
        body: "Serve it from your own domain, verified with a TXT record.",
      },
      {
        icon: "palette",
        title: "Branding",
        body: "Your name, logo, colors and theme.",
      },
      {
        icon: "lightbulb",
        title: "Suggestions while typing",
        body: "Articles that may answer a question appear as customers write.",
      },
      {
        icon: "smile",
        title: "Article feedback",
        body: "Customers say whether an article helped, and what was missing.",
      },
      {
        icon: "bot",
        title: "AI knowledge source",
        body: "The assistant answers widget conversations from your articles.",
      },
      {
        icon: "code",
        title: "Admin UI, CLI & REST API",
        body: "Author articles visually in the app or automate articles, translations, redirects, freshness and search insights via API.",
      },
    ],
    steps: [
      {
        title: "Add your languages",
        body: "Pick a default language and add others in Settings › Languages, with homepage text for each.",
      },
      {
        title: "Publish your articles",
        body: "Create collections and publish articles in the Help Center editor, CLI, or REST API.",
      },
      {
        title: "Put it on your domain",
        body: "Add a help center domain in Settings › Domain, and your logo and colors in Settings › Branding.",
      },
    ],
    capabilities: [
      "Public help center",
      "Help center article editor",
      "Collections",
      "Pages per locale",
      "Search",
      "Custom domain",
      "Branding",
      "Article suggestions while typing",
      "AI knowledge source",
    ],
    api: [
      "Writing and editing articles (UI + API)",
      "Redirect rules",
      "Translations",
      "Freshness tracking",
      "Search insights",
      "Article ratings",
    ],
    faq: [
      {
        question: "How do I write articles?",
        answer:
          "Directly in the built-in Help Center editor inside the app, or programmatically via the REST API and CLI (`docs import`).",
      },
      {
        question: "Can I host it on my own domain?",
        answer: "Yes. Set a custom domain in your workspace settings.",
      },
      {
        question: "Can I publish in more than one language?",
        answer:
          "Yes. Add languages in Settings › Languages, and each article gets a page per language. Translations are saved through the API, which can also write AI draft translations when you publish.",
      },
      {
        question: "Can customers rate articles?",
        answer:
          "Yes. Each article asks whether it answered the question, and a “No” lets the customer say what was missing. Ratings and search insights are read through the API.",
      },
      {
        question: "Which plans include it?",
        answer:
          "Every plan includes the help center, a page per language, article feedback and suggestions while customers type. A custom domain is included from Growth, and search insights and freshness tracking from Business.",
      },
    ],
  },
  {
    slug: "status",
    name: "Status page",
    title: "Tell customers what's happening before they ask",
    description:
      "A public status page in the same workspace as your inbox and help center.",
    metaDescription:
      "Public status page with current status, incident history, uptime and upcoming maintenance, managed in the Admin UI and REST API.",
    visual: "status",
    rows: [
      {
        title: "Current status at a glance",
        body: "Customers see what's working, what isn't, and what's planned.",
      },
      {
        title: "Incident history",
        body: "Every incident gets its own page with its updates, plus history and uptime.",
      },
      {
        title: "Planned maintenance",
        body: "Upcoming maintenance shows on the page before it starts.",
      },
    ],
    story: [
      "The page is managed in the Status Page Admin UI or automated through the REST API. You create **components**, group them the way your product is built, and set each one to operational, degraded performance, partial outage, major outage or under maintenance. Nothing watches your services for you, so a status changes only when your team or your monitoring scripts set it, and each component's daily uptime is calculated from those statuses.",
      "When something breaks, you post an **incident** with an impact of minor, major or critical and the components it affects. It gets its own page and appears under active incidents, and each update you post moves it from investigating to identified, monitoring and resolved. Subscribers get an email for every published incident and update unless you turn email off for that incident, and the resolved incident stays in the page's history.",
      "Planned work is posted as a **maintenance window** with a start and end time. It shows under upcoming maintenance before it begins and can start and complete on its own at those times. While it runs, the affected components show as under maintenance, and subscribers get an email when it starts. With the status page turned on as a knowledge source, the assistant reads your current status when it answers customers.",
    ],
    overview: {
      title: "Four places your status shows up",
      subtitle: "from the public page to the assistant",
    },
    sections: [
      {
        id: "current",
        label: "Current status",
        icon: "activity",
        title: "Current status at a glance",
        body: "Customers see the state of each component and any active incident as soon as they open the page.",
        points: [
          {
            lead: "Component states",
            text: "operational, degraded performance, partial outage, major outage or under maintenance",
          },
          {
            lead: "Groups",
            text: "group components the way your product is built",
          },
          {
            lead: "Active incidents",
            text: "open incidents show in their own section",
          },
          {
            lead: "Who can see it",
            text: "anyone, signed-in visitors or chosen segments, set through the API",
          },
        ],
        visual: { shot: "status" },
      },
      {
        id: "incidents",
        label: "Incidents",
        icon: "alert",
        title: "Every incident gets its own page",
        body: "Post updates as you work, from investigating to resolved. The page keeps the history, and subscribers get each update by email.",
        points: [
          {
            lead: "Timeline",
            text: "investigating, identified, monitoring and resolved updates in order",
          },
          {
            lead: "Impact",
            text: "minor, major or critical, with the affected components listed",
          },
          {
            lead: "History and uptime",
            text: "past incidents and daily uptime per component stay on the page",
          },
          {
            lead: "Subscriber email",
            text: "sent for each published incident and update, unless you turn it off for that incident",
          },
        ],
        visual: { vignette: "status-board" },
      },
      {
        id: "maintenance",
        label: "Maintenance",
        icon: "calendar",
        title: "Planned maintenance, announced ahead",
        body: "Schedule a window and it shows under upcoming maintenance before it starts.",
        points: [
          {
            lead: "Scheduled windows",
            text: "planned start and end times on the page",
          },
          {
            lead: "Automatic start",
            text: "windows can start and complete on their own at the planned times",
          },
          {
            lead: "Component status",
            text: "affected components show as under maintenance while it runs",
          },
        ],
        visual: { shot: "status" },
      },
      {
        id: "assistant",
        label: "AI knowledge",
        icon: "bot",
        title: "The assistant knows what's down",
        body: "Turn on the status page as a knowledge source, and the assistant can use your current status when it answers customers.",
        points: [
          {
            lead: "One switch",
            text: "the status page is a source in Settings › Conversations › AI",
          },
          {
            lead: "Extra instructions",
            text: "tell it to share the status page link when a service is down",
          },
          {
            lead: "Same workspace",
            text: "no separate tool to keep in sync with your inbox",
          },
        ],
        visual: { vignette: "assistant-sources" },
      },
    ],
    included: [
      {
        icon: "activity",
        title: "Component status",
        body: "Five states per component, in groups you define.",
      },
      {
        icon: "alert",
        title: "Incident pages",
        body: "A page per incident with its impact, components and updates.",
      },
      {
        icon: "chart",
        title: "Uptime history",
        body: "Daily uptime for each component, calculated from the statuses you set.",
      },
      {
        icon: "calendar",
        title: "Planned maintenance",
        body: "Scheduled windows that can start and finish on time by themselves.",
      },
      {
        icon: "bell",
        title: "Subscriber email",
        body: "Email for each published incident and update.",
      },
      {
        icon: "lock",
        title: "Private pages",
        body: "Limit the page, or single components, to signed-in visitors or segments.",
      },
      {
        icon: "file",
        title: "Update templates",
        body: "Saved incident text for the updates you post often.",
      },
      {
        icon: "code",
        title: "REST API",
        body: "Post incidents and updates from your own scripts and tools.",
      },
      {
        icon: "bot",
        title: "AI knowledge source",
        body: "The assistant can read your current status.",
      },
    ],
    steps: [
      {
        title: "Open Status Page settings",
        body: "Manage components, incidents, and maintenance windows directly in the Status Page Admin UI, or connect your monitoring scripts with a REST API key.",
      },
      {
        title: "Add your components",
        body: "Create components and groups, then publish the page and choose who can see it.",
      },
      {
        title: "Post incidents and maintenance",
        body: "Post an incident or schedule a window, and add updates as things change. Subscribers get an email.",
      },
    ],
    capabilities: [
      "Public status page",
      "Admin UI & REST API incident management",
      "Incident pages",
      "Incident history",
      "Uptime",
      "Upcoming maintenance",
    ],
    api: [
      "Components and groups (UI + API)",
      "Posting incidents (UI + API)",
      "Update templates",
      "Subscribers",
    ],
    faq: [
      {
        question: "How do I post an incident?",
        answer:
          "Directly from the Status Page Admin UI or programmatically through the REST API. The public page shows it straight away.",
      },
      {
        question: "Is it a separate product?",
        answer:
          "No. It lives in the same workspace as your inbox, help center and feedback boards.",
      },
      {
        question: "Does it monitor my services?",
        answer:
          "No. You set component statuses and post incidents in the Status Page Admin UI or through the REST API from your own monitoring scripts. Uptime is calculated from the statuses you set.",
      },
      {
        question: "Do subscribers get notified?",
        answer:
          "Yes. Subscribers get an email for each published incident and update, and when planned maintenance starts. You add, import and export subscribers through the API.",
      },
      {
        question: "Can I limit who sees it?",
        answer:
          "Yes. The page can be public, limited to signed-in visitors or limited to chosen segments. Single components can be limited to segments too.",
      },
    ],
  },
  {
    slug: "feedback",
    name: "Feedback boards",
    title: "Collect feedback where customers already talk to you",
    description:
      "Boards, votes and comments, with duplicates caught and feedback pulled out of support conversations.",
    metaDescription:
      "Feedback boards with voting, comments, triage, duplicate detection, insights, surveys and feedback detected in support conversations.",
    visual: "roadmap",
    rows: [
      {
        title: "Boards for every audience",
        body: "Boards with custom fields, votes and comments, shared publicly or kept private.",
        visual: "loop-post",
      },
      {
        title: "One request, counted once",
        body: "A triage queue for new posts and duplicate detection that keeps votes together.",
        visual: "duplicate-pair",
      },
      {
        title: "Feedback from support",
        body: "Autopilot spots requests in conversations. Accept each one as a new post or a vote.",
        visual: "autopilot-signal",
      },
    ],
    story: [
      "Each **board** collects one kind of feedback and is public, open to signed-in people, limited to chosen segments or kept to your team. A customer writing a post gets a suggested title and board as they type and fills in any custom fields the board asks for. Each voter can say whether the request is nice to have, important or a blocker, and readers can translate a post into their own language in one click.",
      "Requests also come from support. A teammate can record one from a conversation or ticket in the customer's name, with their vote, and the customer sees it in the thread. **Autopilot** reads conversations and tickets for the requests nobody recorded and lists each one with the post it matches, or as a new request. Nothing changes until a teammate accepts it, which adds the vote or creates the post, or dismisses it.",
      "New posts wait in **Triage**, where a teammate scores them with RICE or your own weighted factors and filters by votes, MRR, score and segment. Revenue at risk adds up the MRR of companies with a blocker vote on an open request. Duplicate detection pairs similar requests with a match score, and merging a pair counts every vote on one post, while a merge made by mistake can be split back out.",
    ],
    overview: {
      title: "Five ways requests get counted",
      subtitle: "from first vote to merged duplicate",
    },
    sections: [
      {
        id: "boards",
        label: "Boards",
        icon: "vote",
        title: "Boards for every kind of feedback",
        body: "Each board collects one kind of feedback, with votes, comments and the fields you need.",
        points: [
          {
            lead: "Visibility",
            text: "public, signed-in only, chosen segments or team only",
          },
          {
            lead: "Custom fields",
            text: "text, number, select, checkbox and date fields, public or internal",
          },
          {
            lead: "Importance votes",
            text: "voters say whether a request is nice to have, important or a blocker",
          },
          {
            lead: "Guest posts",
            text: "let visitors post and vote without an account",
          },
          {
            lead: "Translation",
            text: "readers translate a post into their language in one click",
          },
        ],
        visual: { vignette: "loop-post" },
      },
      {
        id: "support",
        label: "From support",
        icon: "message",
        title: "Requests straight from support conversations",
        body: "Record a request from the conversation it came up in. The customer's vote is added, and they see the request in the thread.",
        points: [
          {
            lead: "New request",
            text: "create a request in the customer's name, with their vote",
          },
          {
            lead: "Link existing",
            text: "add the customer's vote to a request that already exists",
          },
          {
            lead: "From tickets",
            text: "record a request for a ticket's requester",
          },
          {
            lead: "Where you heard it",
            text: "log requests from calls, meetings, email or chat with their source",
          },
        ],
        visual: { vignette: "loop-conversation" },
      },
      {
        id: "autopilot",
        label: "Autopilot",
        icon: "zap",
        title: "Autopilot finds the requests you missed",
        body: "Autopilot reads support conversations and tickets for feature requests. Accept each one as a vote or a new post.",
        points: [
          {
            lead: "Matched",
            text: "requests that match a post show its board and vote count",
          },
          {
            lead: "New",
            text: "requests with no match can become a new post",
          },
          {
            lead: "Reviewed by people",
            text: "nothing changes until a teammate accepts or dismisses it",
          },
        ],
        visual: { vignette: "autopilot-signal" },
      },
      {
        id: "triage",
        label: "Triage",
        icon: "filter",
        title: "Triage new posts and rank them",
        body: "New posts wait in Triage. Score them, filter by revenue and votes, and sort by what matters to you.",
        points: [
          {
            lead: "RICE",
            text: "reach, impact, confidence and effort for each request",
          },
          {
            lead: "Your own factors",
            text: "weighted scoring factors you define in settings",
          },
          {
            lead: "Revenue at risk",
            text: "MRR from companies with a blocker vote on an open request",
          },
          {
            lead: "Filters",
            text: "minimum votes, MRR or score, and customer segment",
          },
          {
            lead: "Moderation",
            text: "hold new posts, likely spam or sensitive details for review",
          },
        ],
        visual: { vignette: "triage-queue" },
      },
      {
        id: "duplicates",
        label: "Duplicates",
        icon: "merge",
        title: "One request, counted once",
        body: "Duplicate detection pairs similar requests with a match score. Merge them, and every vote counts on one post.",
        points: [
          {
            lead: "AI pairs",
            text: "each suggestion shows how closely the two requests match",
          },
          {
            lead: "Merge or vote",
            text: "merge the pair, or vote for the other request instead",
          },
          {
            lead: "Unmerge",
            text: "split a merged request back out if it was a mistake",
          },
          {
            lead: "Dismiss",
            text: "set a pair aside, and restore it later if needed",
          },
        ],
        visual: { vignette: "duplicate-pair" },
      },
    ],
    included: [
      {
        icon: "vote",
        title: "Boards and voting",
        body: "Public, signed-in, segment or team-only boards with votes and comments.",
      },
      {
        icon: "list",
        title: "Custom fields",
        body: "Ask for the details you need when someone submits a post.",
      },
      {
        icon: "filter",
        title: "Triage and scoring",
        body: "A triage queue with RICE, your own factors, MRR and revenue at risk.",
      },
      {
        icon: "merge",
        title: "Duplicates and merges",
        body: "AI-suggested pairs, merges that keep every vote, and unmerge.",
      },
      {
        icon: "chart",
        title: "Insights",
        body: "New posts and votes, sentiment, topics and a weekly trend.",
      },
      {
        icon: "smile",
        title: "Surveys and CSAT",
        body: "NPS, CSAT, customer effort, product-market fit, polls and open questions.",
      },
      {
        icon: "sparkles",
        title: "AI writing help",
        body: "A suggested title and board while customers write a post.",
      },
      {
        icon: "languages",
        title: "Automatic translation",
        body: "Readers translate posts into their language in one click.",
      },
      {
        icon: "shield",
        title: "Moderation",
        body: "Hold new posts, likely spam or sensitive details for review.",
      },
    ],
    steps: [
      {
        title: "Create a board",
        body: "Add a board in Settings › Feedback, choose who can see it and add any custom fields.",
      },
      {
        title: "Share it",
        body: "Copy the board link, a ready-to-paste message or the widget snippet from the Share page.",
      },
      {
        title: "Triage what comes in",
        body: "Review new posts in Triage, merge duplicates and accept the requests Autopilot found.",
      },
    ],
    capabilities: [
      "Boards",
      "Voting",
      "Comments",
      "Custom board fields",
      "Triage queue",
      "Duplicate detection",
      "Insights",
      "Surveys and CSAT",
      "AI title suggestions",
      "Automatic translation",
      "Post merges",
      "Demand scoring",
      "Moderation",
    ],
    api: [],
    faq: [
      {
        question: "Can a support conversation become a feedback post?",
        answer:
          "Yes. Autopilot suggests requests it finds in conversations, and a teammate accepts each as a post or a vote.",
      },
      {
        question: "Do you support surveys?",
        answer: "Yes, including CSAT surveys for customers.",
      },
      {
        question: "Can a board be private?",
        answer:
          "Yes. Each board is public, open to signed-in people, limited to chosen segments or team only. You can also make the whole portal private and limit it to the email domains you allow.",
      },
      {
        question: "How are duplicates found?",
        answer:
          "AI compares new requests with existing ones and suggests pairs with a match score. A teammate merges or dismisses each pair, and a merged request's votes count on the main one.",
      },
      {
        question: "Can I import feedback from another tool?",
        answer:
          "Yes. Import posts from a CSV file in Settings › Data & Import. A CSV export from another feedback tool usually works as it is. Vote counts aren't imported.",
      },
      {
        question: "Which features need a higher plan?",
        answer:
          "Boards, votes, comments, duplicates, statuses, tags and custom fields are on every plan. Surveys, CSAT emails and Autopilot are included from Growth. Demand scoring and insights are included from Business.",
      },
    ],
  },
  {
    slug: "roadmap-changelog",
    name: "Roadmap & changelog",
    title: "Show what's next, then tell everyone it shipped",
    description:
      "A roadmap fed by feedback, and a changelog that notifies your subscribers.",
    metaDescription:
      "Roadmap fed by feedback posts and a changelog that notifies subscribers, linked to the project tasks behind each request.",
    visual: "changelog",
    rows: [
      {
        title: "A roadmap customers can follow",
        body: "Posts move through roadmap columns from planned to shipped.",
        visual: "loop-roadmap",
      },
      {
        title: "Linked to the real work",
        body: "Create or link a task in your project boards from any feedback post.",
        visual: "loop-task",
      },
      {
        title: "Close the loop",
        body: "Publish a changelog entry and notify your subscribers.",
        visual: "loop-changelog",
      },
    ],
    story: [
      "Feedback requests sit on the roadmap board in **status** columns, and your team drags each one to a new status with the mouse or the keyboard as plans change. With the public roadmap turned on, customers see the same requests on your portal under planned, in progress and recently shipped. Identified widget users also see which shipped requests they voted for, and a link from the roadmap sends anyone with a new idea to your feedback board.",
      "From any request, a teammate creates a project **task** or links an existing one by key or title. A new task carries the request text, a link back and the vote counts, but no customer names. A board can also create the task by itself when a request reaches a status you choose, and when the linked task is done, the request moves to the status you picked.",
      "When the work ships, you write a **changelog entry** in Markdown, or pick up to 25 shipped requests and edit the AI draft, then link the requests it answers and publish now or on a schedule. Publishing tells the voters and followers of those requests that what they asked for has shipped. The entry also appears on your portal, in the RSS feed and beside the widget launcher, and changelog subscribers get it by email when you choose to notify them.",
    ],
    overview: {
      title: "Five steps from planned to shipped",
      subtitle: "and everyone who asked hears about it",
    },
    sections: [
      {
        id: "roadmap",
        label: "Roadmap",
        icon: "map",
        title: "Plan on one roadmap board",
        body: "Requests sit in status columns that your team drags them across. Filter by board and hide the columns you don't need.",
        points: [
          {
            lead: "Drag and drop",
            text: "move a request to a new status with the mouse or the keyboard",
          },
          {
            lead: "Board filter",
            text: "show one board's requests or all of them",
          },
          {
            lead: "Card details",
            text: "choose whether cards show votes, author, board and date",
          },
          {
            lead: "Column views",
            text: "show active, done or all columns",
          },
        ],
        visual: { shot: "feedback" },
      },
      {
        id: "public-roadmap",
        label: "Public roadmap",
        icon: "eye",
        title: "A roadmap customers can follow",
        body: "Turn on the public roadmap, and customers see what's planned, in progress and shipped.",
        points: [
          {
            lead: "On your portal",
            text: "planned, in progress and recently shipped columns",
          },
          {
            lead: "Suggest a feature",
            text: "a link from the roadmap to your feedback board",
          },
          {
            lead: "Marked for them",
            text: "identified widget users see which shipped requests they voted for",
          },
          {
            lead: "Private if needed",
            text: "turn the public roadmap off and keep it for your team",
          },
        ],
        visual: { vignette: "loop-roadmap" },
      },
      {
        id: "tasks",
        label: "Delivery",
        icon: "kanban",
        title: "Linked to the work behind each request",
        body: "Create or link a project task from any request. The task gets the request text and demand, and its status flows back.",
        points: [
          {
            lead: "Create a task",
            text: "with the request text, a link back and the vote counts, but no customer names",
          },
          {
            lead: "Link a task",
            text: "find an existing task by key or title",
          },
          {
            lead: "Automatic tasks",
            text: "moving a request to a status you choose creates its task",
          },
          {
            lead: "Status flows back",
            text: "when a linked task is done, the request moves to the status you pick",
          },
        ],
        visual: { vignette: "loop-task" },
      },
      {
        id: "changelog",
        label: "Changelog",
        icon: "megaphone",
        title: "A changelog written from what shipped",
        body: "Write entries in Markdown, link the requests they answer, and publish now or on a schedule.",
        points: [
          {
            lead: "Draft from requests",
            text: "pick shipped requests and get an AI draft to review",
          },
          {
            lead: "Rewrite with AI",
            text: "make selected text shorter, friendlier or more formal, or fix its grammar",
          },
          {
            lead: "Linked requests",
            text: "each entry shows the feedback behind it and how many people asked",
          },
          {
            lead: "Other languages",
            text: "add a version of an entry for each language",
          },
          {
            lead: "Tags and scheduling",
            text: "tag entries by type and publish them later",
          },
        ],
        visual: { shot: "changelog" },
      },
      {
        id: "notify",
        label: "Close the loop",
        icon: "bell",
        title: "Tell everyone who asked",
        body: "Publishing an entry tells the voters and followers of its linked requests that their request shipped.",
        points: [
          {
            lead: "Subscribers",
            text: "people who subscribe to the changelog get new entries by email",
          },
          {
            lead: "Request updates",
            text: "email followers, reply in linked conversations, comment on the request or post to Slack",
          },
          {
            lead: "In the widget",
            text: "a new entry shows beside the launcher or opens once",
          },
          {
            lead: "RSS and engagement",
            text: "an RSS feed for readers, and reader and reaction counts for you",
          },
        ],
        visual: { vignette: "loop-changelog" },
      },
    ],
    included: [
      {
        icon: "map",
        title: "Team roadmap",
        body: "Drag requests across status columns, filtered by board.",
      },
      {
        icon: "eye",
        title: "Public roadmap",
        body: "Planned, in progress and shipped, on your portal.",
      },
      {
        icon: "kanban",
        title: "Task links",
        body: "Create or link project tasks from any request.",
      },
      {
        icon: "workflow",
        title: "Task sync",
        body: "New tasks on a status change, and status updates when tasks are done.",
      },
      {
        icon: "megaphone",
        title: "Changelog",
        body: "Markdown entries with tags, linked requests and scheduled publishing.",
      },
      {
        icon: "sparkles",
        title: "AI drafting",
        body: "Drafts from shipped requests and rewrites of selected text.",
      },
      {
        icon: "languages",
        title: "Entry translations",
        body: "A version of each entry for every language you write in.",
      },
      {
        icon: "bell",
        title: "Subscriber email",
        body: "Subscribers and the people who asked hear when it ships.",
      },
      {
        icon: "chart",
        title: "Engagement",
        body: "Readers and reactions for every published entry.",
      },
    ],
    steps: [
      {
        title: "Turn on the roadmap",
        body: "Switch on the public roadmap in Settings › Feedback, then move requests across the Roadmap board.",
      },
      {
        title: "Connect a project",
        body: "In a board's voting and task sync settings, pick a delivery project so requests become tasks.",
      },
      {
        title: "Publish the changelog",
        body: "Turn on the public changelog in Settings › Changelog, write an entry, link its requests and publish.",
      },
    ],
    capabilities: [
      "Roadmap",
      "Changelog",
      "Changelog settings",
      "Subscriber notifications",
      "Tasks linked to posts",
      "AI-drafted entries",
      "Changelog translations",
      "Engagement tracking",
    ],
    api: ["Draft and ship releases"],
    faq: [
      {
        question: "Who gets notified?",
        answer:
          "Changelog subscribers, when you choose to notify them for an entry.",
      },
      {
        question: "Can the roadmap be private?",
        answer:
          "Yes. Boards and roadmaps can be public or limited to your team.",
      },
      {
        question: "Where do customers see updates?",
        answer:
          "On your portal's changelog, in the widget, in an RSS feed, and by email if they subscribe.",
      },
      {
        question: "Does finishing a task update the request?",
        answer:
          "Yes, with task sync on. When a linked task is done, the request moves to the status you chose for that board.",
      },
      {
        question: "Can AI write the entry?",
        answer:
          "It can draft one. Pick up to 25 shipped requests, and review the draft before you save or publish it.",
      },
      {
        question: "Can I write entries in more than one language?",
        answer:
          "Yes. Add a version of an entry for each language. Readers see their language, and everyone else sees the main text.",
      },
    ],
  },
  {
    slug: "projects",
    name: "Projects",
    title: "Project boards that stay out of the way",
    description:
      "Plan and ship the work behind every request, linked back to the feedback that started it.",
    metaDescription:
      "Project boards, lists, task relations, custom fields, time tracking, calendar feeds, realtime updates, imports and Git sync.",
    visual: "projects",
    rows: [
      {
        title: "Boards and lists",
        body: "Fast kanban boards and list views that update live for everyone.",
      },
      {
        title: "Linked work",
        body: "Task relations, labels and custom fields. Gantt charts with the Gantt plugin.",
      },
      {
        title: "Connected to your code",
        body: "Sync with GitHub, GitLab and Gitea, and import from Jira, Linear, Trello, Plane and Planka.",
      },
    ],
    story: [
      "Each project holds **tasks** that move through the columns set in its settings. The same tasks show as a kanban board, a list, a backlog and a calendar, and a change made by one person reaches everyone viewing the project as it happens. A task can carry subtasks, checklists, labels, custom fields and relations such as blocks, blocked by and relates to.",
      "A task created from a feedback request carries the request text, a link back and the vote counts, without customer names. When that task is done, the request moves to the status chosen in the board's settings. Tasks with start and due dates appear on the calendar view and the **Gantt timeline**, where dragging moves them or changes their dates, and a calendar feed filtered by label puts them in your own calendar app.",
      "A project can sync its tasks with GitHub issues in both directions, or with GitLab or Gitea issues. Linked **pull requests** show their state on the task, and the project's automations move a linked task when something happens in the repository. Task updates can also go to your team's chat in Slack, Discord, Mattermost or Telegram, or to any webhook.",
    ],
    overview: {
      title: "Four ways into the same tasks",
      subtitle: "from a customer request to a pull request",
    },
    sections: [
      {
        id: "boards",
        label: "Boards",
        icon: "kanban",
        title: "Boards, lists and a backlog",
        body: "Plan work on a kanban board or in a list, and keep later work in the backlog. Changes show up for everyone right away.",
        points: [
          {
            lead: "Views",
            text: "board, list, backlog and calendar for every project",
          },
          {
            lead: "Live updates",
            text: "everyone viewing a board sees changes as they happen",
          },
          {
            lead: "Task detail",
            text: "subtasks, checklists, labels, custom fields and related tasks",
          },
          {
            lead: "Bulk changes",
            text: "select tasks to assign, move, archive or delete them together",
          },
          {
            lead: "Search",
            text: "find any task across projects by title or short ID",
          },
        ],
        visual: { shot: "board" },
      },
      {
        id: "feedback",
        label: "From feedback",
        icon: "link",
        title: "Work that starts from a customer request",
        body: "Tasks created from feedback carry the request text, a link back and the demand, so the team knows why the work matters.",
        points: [
          {
            lead: "Demand on the task",
            text: "vote counts travel with the task, without customer names",
          },
          {
            lead: "Automatic tasks",
            text: "a request moved to a status you choose gets its task in the project you pick",
          },
          {
            lead: "Status sync",
            text: "finishing the task moves the request to the status you chose",
          },
        ],
        visual: { vignette: "loop-task" },
      },
      {
        id: "schedule",
        label: "Schedule",
        icon: "calendar",
        title: "Dates on a calendar and a timeline",
        body: "Give tasks start and due dates, then see them on a calendar, a Gantt timeline or in your own calendar app.",
        points: [
          {
            lead: "Calendar view",
            text: "a month of scheduled tasks for each project",
          },
          {
            lead: "Gantt timeline",
            text: "drag tasks to move them or resize their dates",
          },
          {
            lead: "Calendar feeds",
            text: "subscribe from your calendar app, filtered by label",
          },
          {
            lead: "Time tracking",
            text: "start a timer on a task and see who logged what",
          },
        ],
        visual: { shot: "list" },
      },
      {
        id: "code",
        label: "Code and chat",
        icon: "github",
        title: "Connected to your code and chat",
        body: "Sync tasks with GitHub, GitLab or Gitea, and send task updates to your team's chat.",
        points: [
          {
            lead: "Issue sync",
            text: "two-way sync between tasks and GitHub issues, plus GitLab and Gitea",
          },
          {
            lead: "Pull requests",
            text: "linked pull requests show their state on the task",
          },
          {
            lead: "Automations",
            text: "move a linked task when something happens in the repository",
          },
          {
            lead: "Chat updates",
            text: "Slack, Discord, Mattermost, Telegram or any webhook",
          },
        ],
        visual: { vignette: "github-issue" },
      },
    ],
    included: [
      {
        icon: "kanban",
        title: "Boards and lists",
        body: "A kanban board, list view and backlog for every project.",
      },
      {
        icon: "link",
        title: "Task relations",
        body: "Blocks, blocked by, relates to, parent tasks and subtasks.",
      },
      {
        icon: "list",
        title: "Custom fields",
        body: "Text, number, date, checkbox and dropdown fields per project.",
      },
      {
        icon: "tag",
        title: "Labels",
        body: "Workspace labels to sort and filter tasks.",
      },
      {
        icon: "clock",
        title: "Time tracking",
        body: "Start and stop a timer on any task.",
      },
      {
        icon: "calendar",
        title: "Calendar feeds",
        body: "Scheduled tasks in your calendar app, filtered by label.",
      },
      {
        icon: "github",
        title: "Git sync",
        body: "GitHub, GitLab and Gitea issue sync, with pull request status.",
      },
      {
        icon: "file",
        title: "Imports",
        body: "Bring projects from Jira, Linear, Trello, Plane or PLANKA.",
      },
      {
        icon: "globe",
        title: "Public link",
        body: "Share a read-only view of a project with anyone.",
      },
    ],
    steps: [
      {
        title: "Create or import a project",
        body: "Start a project, or import one from Jira, Linear, Trello, Plane or PLANKA in your workspace settings.",
      },
      {
        title: "Shape the workflow",
        body: "Set the board's columns and automations, and add custom fields, in the project's settings.",
      },
      {
        title: "Connect your repository",
        body: "Link GitHub, GitLab or Gitea in the project's integrations, then invite your team.",
      },
    ],
    capabilities: [
      "Kanban boards",
      "List view",
      "Task relations",
      "Custom fields",
      "Labels",
      "Time entries",
      "Calendar feed",
      "Search",
      "Plugins",
    ],
    api: [],
    faq: [
      {
        question: "Can I import from another tool?",
        answer: "Yes: Jira, Linear, Trello, Plane and Planka.",
      },
      {
        question: "Does it update in real time?",
        answer: "Yes. Changes reach everyone viewing the board straight away.",
      },
      {
        question: "Does it sync with GitHub?",
        answer:
          "Yes. Each project can sync with GitHub issues both ways, or with GitLab or Gitea. Linked pull requests show on the task.",
      },
      {
        question: "Can I see work on a timeline?",
        answer:
          "Yes. Each project has a calendar view and a Gantt timeline, and calendar feeds put scheduled tasks in your calendar app.",
      },
      {
        question: "Can people outside the workspace see a project?",
        answer:
          "Only if you turn on its public link. Anyone with the link can view the board and its tasks, but can't change anything.",
      },
      {
        question: "Which plans include projects?",
        answer:
          "Every plan. Boards, lists, Gantt timelines, custom fields, labels, time tracking and links from requests to tasks are all included from Starter.",
      },
    ],
  },
  {
    slug: "widget",
    name: "Messenger widget",
    title: "A messenger that looks like part of your product",
    description:
      "Chat, help articles, feedback and surveys in one widget you can install in minutes.",
    metaDescription:
      "Embeddable messenger widget with a JavaScript SDK and React hooks: chat, help search, feedback, surveys and verified user identity.",
    visual: "assistant",
    rows: [
      {
        title: "Install your way",
        body: "One script tag, or the JavaScript SDK with React hooks.",
      },
      {
        title: "Knows who's asking",
        body: "Identify signed-in users with verified tokens. Anonymous visitors merge into their profile when they sign in.",
      },
      {
        title: "More than chat",
        body: "Customers search help articles, post feedback, answer surveys and check their open requests.",
      },
    ],
    story: [
      "The widget loads from one script tag in your page's head, or from the JavaScript SDK with React hooks and typed events. It opens as one panel with the tabs you turn on in settings, chosen from Home, Messages, Help, Feedback, Changelog and Tickets. Its own text follows the visitor's browser in one of 13 languages, laid out right to left for Arabic.",
      "A visitor starts out anonymous. Once they sign in to your product, your server signs a **token** with the widget secret and passes it to the widget, which accepts only identities your server signed. Their earlier conversations and votes move to that person, and the token can carry their company, segments and custom attributes. Every message also records the page address, the browser and any metadata you attach.",
      "A new message opens a **conversation** in your inbox, where the assistant replies first if it's turned on and hands off to your team with a private note when it can't help. An anonymous visitor can leave an email address so the reply still reaches them. In the same panel, customers search and read help articles, post ideas and vote, answer the active surveys on the home screen, and follow their posts, votes, tickets and what shipped.",
    ],
    overview: {
      title: "Five parts of one widget",
      subtitle: "from script tag to known customer",
    },
    sections: [
      {
        id: "panel",
        label: "One panel",
        icon: "palette",
        title: "Looks like part of your product",
        body: "Pick the tabs customers see and match the widget to your brand: Home, Messages, Help, Feedback, Changelog and Tickets.",
        points: [
          {
            lead: "Tabs",
            text: "turn each tab on or off in settings",
          },
          {
            lead: "Home cards",
            text: "article search, new conversation, feedback, latest updates or a link",
          },
          {
            lead: "Header and launcher",
            text: "plain, gradient, pattern or image header, bottom left or right, with your own label",
          },
          {
            lead: "Light or dark",
            text: "follow the visitor's setting or pick one",
          },
          {
            lead: "13 languages",
            text: "the widget's own text follows the visitor's browser, right to left for Arabic",
          },
        ],
        visual: { vignette: "brand-widget" },
      },
      {
        id: "answers",
        label: "AI answers",
        icon: "bot",
        title: "Answers before your team has to",
        body: "The assistant replies to new conversations from your knowledge, and help search answers questions from your articles.",
        points: [
          {
            lead: "Help search",
            text: "customers search and read articles without leaving your product",
          },
          {
            lead: "Cited answers",
            text: "help search answers name the articles they came from",
          },
          {
            lead: "Handoff",
            text: "your team takes over with a private note when the assistant can't help",
          },
          {
            lead: "Reply by email",
            text: "anonymous visitors can leave an email address for the reply",
          },
        ],
        visual: { vignette: "assistant-answer" },
      },
      {
        id: "identity",
        label: "Identity",
        icon: "user-check",
        title: "Knows who's asking",
        body: "Your server signs a token for each signed-in user, so conversations, votes and tickets attach to the right customer.",
        points: [
          {
            lead: "Signed tokens",
            text: "the widget accepts only identities your server signed",
          },
          {
            lead: "Anonymous to known",
            text: "earlier conversations and votes move to the person when they sign in",
          },
          {
            lead: "Customer data",
            text: "pass a company, segments and custom attributes in the token",
          },
          {
            lead: "Page context",
            text: "messages carry the page address, the browser and any metadata you attach",
          },
        ],
        visual: { shot: "inbox" },
      },
      {
        id: "feedback",
        label: "Feedback",
        icon: "lightbulb",
        title: "Feedback and updates inside your app",
        body: "Customers post ideas, vote and comment in the widget, and new changelog entries come to them.",
        points: [
          {
            lead: "Post and vote",
            text: "customers submit ideas, vote and reply to comments",
          },
          {
            lead: "Pre-filled forms",
            text: "open the new post form with a title, text and board already set",
          },
          {
            lead: "New updates",
            text: "the newest entry shows beside the launcher or opens once",
          },
          {
            lead: "Their requests",
            text: "customers follow their posts, votes, tickets and what shipped",
          },
        ],
        visual: { vignette: "loop-post" },
      },
      {
        id: "developers",
        label: "Developers",
        icon: "code",
        title: "Install it your way",
        body: "Add one script tag, or use the JavaScript SDK with React hooks and typed events.",
        points: [
          {
            lead: "Script tag",
            text: "paste one line into your page's head",
          },
          {
            lead: "React hooks",
            text: "start the widget and listen to its events from your components",
          },
          {
            lead: "Deep links",
            text: "open a view, article, post or pre-filled message from your own UI",
          },
          {
            lead: "Your own launcher",
            text: "open it from any element, or render it inline on the page",
          },
          {
            lead: "Events",
            text: "react to new posts, votes, comments, unread counts and more",
          },
        ],
        visual: { vignette: "brand-widget" },
      },
    ],
    included: [
      {
        icon: "code",
        title: "JavaScript SDK",
        body: "A script tag, or a typed SDK for any framework.",
      },
      {
        icon: "wrench",
        title: "React hooks",
        body: "Start the widget and listen to its events from your components.",
      },
      {
        icon: "lock",
        title: "Verified identity",
        body: "Tokens your server signs with the widget secret.",
      },
      {
        icon: "users",
        title: "Anonymous to known",
        body: "Earlier activity moves to the person when they sign in.",
      },
      {
        icon: "search",
        title: "Help search",
        body: "Search articles and read them inside the widget.",
      },
      {
        icon: "lightbulb",
        title: "Feedback",
        body: "Post ideas, vote and comment without leaving your app.",
      },
      {
        icon: "smile",
        title: "Surveys",
        body: "Active surveys show on the widget's home screen.",
      },
      {
        icon: "ticket",
        title: "My requests",
        body: "Posts they wrote or voted on, their tickets and updates that shipped.",
      },
      {
        icon: "shield",
        title: "Consent controls",
        body: "Start with tracking off, and Do Not Track and GPC are respected.",
      },
    ],
    steps: [
      {
        title: "Copy the snippet",
        body: "Get the embed code from the Share page or Settings › Conversations › Widget. A ready prompt for AI coding assistants is there too.",
      },
      {
        title: "Pick tabs and style",
        body: "Choose the tabs, home cards, greeting and launcher position in Settings › Conversations › Widget.",
      },
      {
        title: "Identify your users",
        body: "Sign a token on your server with the widget secret from Settings › Login, and pass it to the widget.",
      },
    ],
    capabilities: [
      "JavaScript SDK",
      "React hooks",
      "Verified identity",
      "Anonymous-to-known merge",
      "Help search",
      "Feedback",
      "Surveys",
      "My requests",
      "Widget settings",
    ],
    api: [],
    faq: [
      {
        question: "Does it work with React?",
        answer:
          "Yes. The SDK ships React hooks for initialising the widget and listening to its events.",
      },
      {
        question: "Can I verify who a user is?",
        answer:
          "Yes. Pass a signed token so conversations attach to the right customer.",
      },
      {
        question: "How do I install it?",
        answer:
          "Paste one script tag into your page, or install the JavaScript SDK from npm. The embed code and a server example for signing tokens are on the Share page.",
      },
      {
        question: "Can I open it from my own button?",
        answer:
          "Yes. Hide the default launcher and open the widget from any element, or render it inline in a container on your page.",
      },
      {
        question: "Which languages does it support?",
        answer:
          "The widget's own text comes in 13 languages, including Arabic laid out right to left. It follows the visitor's browser unless you set a language. Your articles and posts show as you wrote them.",
      },
      {
        question: "Can it wait for cookie consent?",
        answer:
          "Yes. Start it with tracking off and turn tracking on once the visitor accepts. Do Not Track and Global Privacy Control stop pageview tracking either way, and the widget itself keeps working.",
      },
    ],
  },
];

export const productPath = (slug: string) => `/product/${slug}`;

// /features: grouped capabilities. `api` lists programmatic / API-first surfaces beyond the core Admin UI.
export const featureGroups: {
  id: string;
  title: string;
  items: string[];
  api?: string[];
  href: string;
}[] = [
  {
    id: "channels",
    title: "Channels",
    items: [
      "Messenger widget & 4 native mobile SDKs",
      "Email with your own domain",
      "Voice AI (Twilio, SIP, WebRTC)",
      "WhatsApp, Instagram DM & Facebook Messenger",
      "Discord & Twilio SMS",
      "Slack Q&A & Operator",
      "Customer portal",
      "GitHub issues",
    ],
    api: ["Webhooks", "MCP server for AI agents"],
    href: productPath("widget"),
  },
  {
    id: "inbox",
    title: "Inbox",
    items: [
      "Inbox views",
      "Presence and reply warnings",
      "Private notes",
      "AI summaries",
      "Macros (Admin UI & REST API)",
      "SLA policies (Admin UI & REST API)",
      "Ticket list",
      "Topics",
    ],
    api: ["Bulk actions", "Merge conversations", "Scheduled send"],
    href: productPath("inbox"),
  },
  {
    id: "ai",
    title: "AI",
    items: [
      "Answers across widget, email, voice & social",
      "Handoff with a note",
      "Knowledge sources",
      "Knowledge gaps to review",
      "Feedback spotted in conversations",
      "Guardrails & decline policies",
      "Action approvals & Remote MCP",
      "Visual DAG automation workflows",
      "BYOK keys (OpenAI, Anthropic, OpenRouter) & AI budgets",
    ],
    api: ["Copilot API", "Usage analytics", "Eval & staged release API"],
    href: productPath("ai"),
  },
  {
    id: "customers",
    title: "Customers",
    items: ["Verified widget identity", "Customer portal accounts"],
    api: [
      "People and companies",
      "Custom attributes",
      "Segments",
      "Timeline",
      "Lead merge",
      "Company import",
    ],
    href: "/api-reference",
  },
  {
    id: "reporting",
    title: "Reporting",
    items: [
      "Feedback insights",
      "CSAT results",
      "Admin overview",
      "Inbox and request counts",
    ],
    api: [
      "Support reporting",
      "Reopen tracking",
      "Visitor analytics",
      "AI analytics",
    ],
    href: "/api-reference",
  },
  {
    id: "self-service",
    title: "Self-service",
    items: [
      "Help center & article authoring",
      "Pages per locale",
      "Custom domain",
      "Status page & incident management",
      "Customer portal",
    ],
    href: productPath("help-center"),
  },
  {
    id: "feedback",
    title: "Feedback and roadmap",
    items: [
      "Feedback boards",
      "Voting",
      "Triage queue",
      "Duplicate detection",
      "Roadmap",
      "Changelog",
      "Subscriber notifications",
    ],
    href: productPath("feedback"),
  },
  {
    id: "projects",
    title: "Projects",
    items: [
      "Kanban boards",
      "List view",
      "Task relations",
      "Custom fields",
      "Time entries",
      "Calendar feed",
      "Imports",
      "Git sync",
    ],
    href: productPath("projects"),
  },
  {
    id: "security",
    title: "Security and control",
    items: [
      "Roles and permissions",
      "API keys with expiry",
      "SSO with your identity provider (Enterprise)",
      "GDPR export and erasure",
      "Retention policies",
      "Row-level security for support data",
    ],
    href: "/security",
  },
];
