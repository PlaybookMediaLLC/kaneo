import { home } from "@/lib/home";
import type { ProductShot } from "@/lib/features";

// Use-case pages reuse the homepage tab copy and point at the product pages that back each claim.
const products: Record<string, string[]> = {
  saas: ["inbox", "ai", "help-center", "widget"],
  product: ["feedback", "roadmap-changelog", "projects", "widget"],
  agencies: ["projects", "help-center", "inbox", "status"],
  "developer-tools": ["feedback", "roadmap-changelog", "projects", "inbox"],
};

// "How it works" for each team, in plain prose. Every claim here is also on a product page,
// which is where each one was checked against the code. **term** sets a term in white.
const stories: Record<string, string[]> = {
  saas: [
    "Customers reach you from the **messenger widget**, email, the customer portal and GitHub issues, and every message lands in the same queue. The assistant answers new widget conversations from your help center and the other sources you choose, and passes what it can't answer to your team with a private note, so nobody starts from scratch.",
    "When a conversation turns out to be a bug or a missing feature, the teammate links it to a feedback request or opens a task on a project board. The customer stays attached to the **request**, so when the fix ships they hear about it, instead of watching a ticket close without a word.",
  ],
  product: [
    "Requests come from public **feedback boards**, from votes inside the widget and from support conversations, where Autopilot spots feature requests and suggests the matching post. Duplicates are merged with their votes, so each need is counted once, with the customers behind it.",
    "You move requests across the roadmap as plans change, and customers follow them on the public roadmap. When the work ships, a **changelog** entry links the requests it answers and tells the people who asked.",
  ],
  agencies: [
    "Each client gets its own **workspace**, with its own inbox, help center, portal and project boards, so one client never sees another's conversations or tasks. The portal and help center can run on the client's own domain once its DNS record checks out.",
    "A request that arrives in a conversation becomes a **task** on that client's board, linked back to the thread. Teammates log time on each task, and replies to the client stay in the same conversation.",
  ],
  "developer-tools": [
    "Developers report problems where they already work: **GitHub issues** arrive in the inbox as conversations, and replies post back as issue comments. Feature ideas go to public feedback boards, where other users vote and comment.",
    "Requests link to tasks on project boards, and GitHub, GitLab and Gitea issue sync keeps issues and tasks connected. When a release ships, the **changelog** links the requests it answers and tells the people who asked.",
  ],
};

// One real screen per team, with numbered markers on the parts that matter to it. x and y
// are fractions of the screenshot, measured from the captured images (sample data). The
// screens tell one story: Maya at Larkspur Freight asks for comments in CSV exports, her vote
// lands on the planned request (61 votes), and the changelog tells the people who asked.
type Pin = { x: number; y: number; text: string };
type Tour = { title: string; shot: ProductShot; pins: Pin[] };
const tours: Record<string, Tour> = {
  saas: {
    title: "One conversation, from question to request",
    shot: "inbox",
    pins: [
      {
        x: 0.418,
        y: 0.128,
        text: "Maya asks for comments in CSV exports. Chat, email, portal and GitHub all land in this queue.",
      },
      {
        x: 0.46,
        y: 0.379,
        text: "Alex answers and adds her vote to the request that already exists, without leaving the conversation.",
      },
      {
        x: 0.46,
        y: 0.515,
        text: "An internal note records that the request is planned with 61 votes. Maya never sees it.",
      },
      {
        x: 0.891,
        y: 0.211,
        text: "Tags sort conversations by subject, so feature requests are easy to find.",
      },
      {
        x: 0.826,
        y: 0.547,
        text: "The AI summary catches up whoever picks the conversation up next.",
      },
    ],
  },
  product: {
    title: "The roadmap Maya's vote landed on",
    shot: "feedback",
    pins: [
      {
        x: 0.219,
        y: 0.126,
        text: "Requests sit in status columns, and your team moves them as plans change.",
      },
      {
        x: 0.755,
        y: 0.503,
        text: "The request Maya voted for from the inbox: planned, with 61 votes from customers and support.",
      },
      {
        x: 0.047,
        y: 0.276,
        text: "Duplicates wait here to be merged, so each need is counted once with all its votes.",
      },
      {
        x: 0.047,
        y: 0.341,
        text: "Autopilot lists requests it found in support conversations, ready to add as votes.",
      },
      {
        x: 0.047,
        y: 0.144,
        text: "When the work ships, the changelog tells everyone who asked.",
      },
    ],
  },
  agencies: {
    title: "A client's portal, under the client's name",
    shot: "helpCenter",
    pins: [
      {
        x: 0.155,
        y: 0.036,
        text: "The client's name and logo, on the client's own domain from Growth up.",
      },
      {
        x: 0.226,
        y: 0.036,
        text: "Feedback, roadmap, updates, help, status and support in one portal for each client.",
      },
      {
        x: 0.344,
        y: 0.264,
        text: "Their customers search the client's articles before they write in.",
      },
      {
        x: 0.154,
        y: 0.134,
        text: "Articles sit in collections, published per language.",
      },
      {
        x: 0.744,
        y: 0.036,
        text: "Requests go to the client's own feedback board, kept apart from every other client.",
      },
    ],
  },
  "developer-tools": {
    title: "A release, and the requests behind it",
    shot: "changelog",
    pins: [
      {
        x: 0.315,
        y: 0.269,
        text: "Each release gets an entry, written in Markdown or drafted by AI from shipped requests.",
      },
      {
        x: 0.315,
        y: 0.489,
        text: "The requests it answers are linked, with their votes.",
      },
      {
        x: 0.315,
        y: 0.531,
        text: "Everyone who asked for it is told that it shipped.",
      },
      {
        x: 0.315,
        y: 0.641,
        text: "Readers react to each entry, and you see the engagement.",
      },
      {
        x: 0.71,
        y: 0.196,
        text: "Subscribers get new entries by email or RSS.",
      },
    ],
  },
};

export const solutions = home.useCases.tabs.map((tab) => ({
  ...tab,
  products: products[tab.id] ?? [],
  story: stories[tab.id] ?? [],
  tour: tours[tab.id],
}));

export const solutionPath = (id: string) => `/solutions/${id}`;
