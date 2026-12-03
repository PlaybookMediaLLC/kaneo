import type { Guide } from "./types";

export const aiSupportAgentOnYourOwnDocs: Guide = {
  slug: "ai-support-agent-on-your-own-docs",
  question:
    "How do I set up an AI support agent that answers from my own docs?",
  title: "How to Set Up an AI Support Agent on Your Own Docs",
  description:
    "How to set up an AI support agent that answers from your own help center: content prep, scope, guardrails, handoff, weekly review, costs and metrics.",
  summary:
    "How these agents work, how to prepare your content, where to draw the line on scope, and how to check that the answers are right.",
  answer:
    "Fix your help center first, because the agent can only be as right as its sources. Then give it a narrow scope, tell it to answer only from your content, make handing off to a person easy, and review unanswered and wrongly answered questions every week. Keep any action that changes an account behind human approval, and judge quality by reading real transcripts, not only by the resolution rate on a dashboard.",
  sections: [
    {
      heading: "How these agents work",
      body: [
        "Most support agents work the same way. When a question comes in, the system searches your content for the passages most related to it, passes those passages to a language model with instructions, and the model writes an answer based on them. This is usually called retrieval-augmented generation.",
        "Two things follow. The agent knows only what is written down, so gaps in your help center become gaps in its answers. And when two articles disagree, it may quote either one. So most of the work is in the content, not the model.",
      ],
    },
    {
      heading: "Prepare the content",
      items: [
        {
          name: "Cover the common questions",
          body: "Sort a few months of conversations by topic and make sure every frequent question has an article. See the help center guide for how.",
        },
        {
          name: "Remove contradictions",
          body: "Search for old articles that describe a previous version of a feature, and update or delete them. Outdated pages are a common source of confident wrong answers.",
        },
        {
          name: "One answer per article",
          body: "Short, focused articles retrieve cleanly. A long page covering ten topics gets pulled in for questions it barely touches.",
        },
        {
          name: "Write down what the model cannot guess",
          body: "Plan limits, regional differences, what each role can do, and what is not supported. Unwritten facts are where models fill gaps with plausible guesses.",
        },
        {
          name: "Add live sources",
          body: "Your status page and changelog, so the agent knows about current incidents and new features instead of answering from last quarter's articles.",
        },
      ],
    },
    {
      heading: "Decide the scope",
      table: {
        columns: ["Topic", "Let the agent answer", "Hand off to a person"],
        rows: [
          [
            "How-to questions",
            "Yes, from articles",
            "When no article covers it",
          ],
          [
            "Known incidents",
            "Yes, from the status page",
            "When the customer reports a new problem",
          ],
          [
            "Billing and refunds",
            "Explain the policy",
            "Any specific refund, credit or dispute",
          ],
          [
            "Account changes",
            "Only with human approval",
            "Anything involving ownership or deletion",
          ],
          [
            "Bug reports",
            "Collect steps and details",
            "Always, with the details attached",
          ],
          ["Angry, legal or security issues", "No", "Immediately"],
        ],
      },
    },
    {
      heading: "Set guardrails",
      body: [
        "Tell the agent to answer only from your sources and to say it does not know otherwise. A plain I do not have an answer for that, let me get someone is far better than a guess.",
        "Rule out promises. The agent should not commit to roadmap dates, pricing exceptions, refunds, or legal positions. Say so in its instructions and test it with customers who push.",
        "Say it is an AI, and make reaching a person one click or one sentence away. A bot that hands off quickly is a short detour. One that loops is a reason to leave.",
        "Keep actions behind approval. If the agent can do things such as change a plan or resend an invoice, have a person approve each action until you trust it, and keep a log of what it did.",
      ],
    },
    {
      heading: "Design the handoff",
      body: [
        "Pass the whole transcript and a short summary to the person who picks it up, so the customer never has to repeat themselves. Tell the customer what happens next and when, and if nobody is online, say when your team is back rather than leaving them waiting.",
      ],
    },
    {
      heading: "Review every week",
      body: [
        "Read the questions the agent could not answer and write the missing articles. Then sample answered conversations and check them against the source articles. Then look at handoffs that should not have been needed, and fix the article or instruction that caused them.",
        "This review is the actual job. An agent left alone drifts out of date as your product changes. One reviewed weekly keeps up.",
      ],
    },
    {
      heading: "What it costs",
      body: [
        "Hosted products often charge per answer. Intercom's pricing page lists $0.99 per Fin outcome, and Front's lists its Autopilot add-on from $0.39 per conversation, both checked in December 2026. Simple to budget, and the bill grows with every conversation the agent handles.",
        "The other model is bringing your own key, where you pay the model provider for tokens directly. To estimate it, run a sample of real questions through the agent and multiply by your monthly volume.",
      ],
    },
    {
      heading: "Doing it in Kaneo",
      body: [
        "Kaneo's assistant answers widget conversations from your help center articles, feedback posts, changelog, status page, and uploaded documents, and hands off to your team. Questions it cannot answer become knowledge-gap drafts for you to review. For your team it drafts replies and summarizes conversations. It has guardrails, any action it proposes waits for approval, and it runs on your own OpenAI or Anthropic key.",
      ],
    },
    {
      heading: "What to measure",
      body: [
        "Define resolution before you count it: for example, a conversation the agent closed with no handoff and no reopen within a week. Track it next to the handoff rate and the wrong-answer rate from your weekly sample. A high resolution rate with a rising wrong-answer rate means customers are giving up, not getting helped.",
        "Compare satisfaction ratings on AI conversations with those handled by people, and count the knowledge gaps you closed each month.",
      ],
    },
  ],
  faq: [
    {
      question: "Do I need to train a model on my docs?",
      answer:
        "No. Support agents search your content at question time and pass the relevant passages to a general model. Updating an article updates the answers, with no retraining.",
    },
    {
      question: "Will an AI support agent make things up?",
      answer:
        "It can, mostly when your content has gaps or contradictions. Instructions to answer only from sources, clear handoff, and a weekly review of sampled answers keep it rare. Test it before launch with the trickiest questions from your inbox.",
    },
    {
      question: "Should customers know they are talking to an AI?",
      answer:
        "Yes. Label it, and make reaching a person easy. It sets the right expectations, and customers who find out later that they were talking to a bot tend to feel misled.",
    },
    {
      question: "Which model provider should I use?",
      answer:
        "Test with your own questions rather than benchmarks. Kaneo works with your own OpenAI or Anthropic key, so you can try both on the same sample and compare answers before you go live.",
    },
  ],
  related: [
    { label: "AI assistant", href: "/product/ai" },
    {
      label: "How to set up a help center",
      href: "/guides/how-to-set-up-a-help-center",
    },
    { label: "Kaneo vs Intercom", href: "/intercom-alternative" },
    { label: "Security", href: "/security" },
  ],
  updatedOn: "2026-12-01",
};
