import type { Guide } from "./types";

export const aiCustomerSupportPricing: Guide = {
  slug: "ai-customer-support-pricing",
  question: "How is AI customer support priced?",
  title: "How AI Customer Support Is Priced (2026)",
  description:
    "Per-resolution, per-seat, credits, included replies and bring your own key: how AI support is priced, and how to estimate your monthly bill with a worked example.",
  summary:
    "The pricing models side by side with listed prices, what each unit measures, a step-by-step estimate, a worked example for a five-person team, and what makes the bill jump.",
  answer:
    "Most AI support is priced in one of five ways. Per resolution, where you pay each time the AI closes a conversation without a person (Intercom Fin at $0.99 an outcome, Help Scout Envoy at $0.75 a resolution). Per conversation or interaction it handles. Per seat, for AI that helps agents (Front Copilot at $20 a seat). A bundle of credits or sessions with a price for more. Or replies included in a flat plan, as Kaneo does with 1,000 to 20,000 a month and $10 per 1,000 extra. Some tools also let you bring your own model key. To estimate your bill, count the conversations the AI would handle, how many it would resolve, and how much your agents would use AI drafting.",
  sections: [
    {
      heading: "The pricing models side by side",
      body: [
        "Prices below are as listed on each vendor's site and checked on December 1, 2026. They are the AI charges only, on top of any seat or plan price.",
      ],
      table: {
        columns: [
          "Model",
          "You pay for",
          "Examples, as listed",
          "How predictable",
        ],
        rows: [
          [
            "Per resolution",
            "Each conversation the AI resolves without a person",
            "Intercom Fin $0.99 per outcome; Help Scout Envoy $0.75; Featurebase Fibi $0.49; Zendesk 5 to 10 per agent included, then $1.50 to $2.00",
            "Low. The bill rises as the AI gets better and as volume grows",
          ],
          [
            "Per conversation or interaction",
            "Each conversation the AI handles",
            "Front Autopilot from $0.39 per conversation; Gorgias $0.90 to $1.00 per automated interaction",
            "Low. The bill follows your volume",
          ],
          [
            "Per seat add-on",
            "Each agent with AI drafting and summaries",
            "Front Copilot $20 per seat a month below Enterprise; Freshdesk Freddy Copilot $29 per agent a month",
            "High. Grows with your team, not your volume",
          ],
          [
            "Credits or sessions",
            "A block of usage, then more blocks",
            "Freshdesk 500 Freddy sessions, then $49 per 100; Crisp $5 to $75 in credits by plan; Chatwoot credits by plan, then $20 per 1,000",
            "Medium. Predictable until you run out",
          ],
          [
            "Included replies",
            "A monthly allowance in the plan, then extra replies",
            "Kaneo 1,000, 5,000 or 20,000 replies by plan, then $10 per 1,000",
            "High. Fixed until you pass the allowance",
          ],
          [
            "Bring your own key",
            "Usage billed by the AI provider directly",
            "Kaneo, on every plan, with OpenAI, Anthropic, or OpenRouter",
            "Depends on the provider's prices and your volume",
          ],
        ],
      },
    },
    {
      heading: "What each unit actually measures",
      body: [
        "The units are not the same, so the prices cannot be compared directly. A resolution or outcome is a whole conversation the AI finished without a person. A conversation or interaction may count whether or not the AI resolved it. A reply is a single message, so one conversation can use several.",
        "Read each vendor's definition before you compare. Questions worth asking: does a conversation count as resolved if the customer simply stops replying? Does a conversation the AI hands to a person still count? Is there a minimum, a commitment, or a different rate if you pay as you go? Zendesk, for example, lists $1.50 per automated resolution committed and $2.00 pay as you go.",
        "In Kaneo, each answer the assistant sends in the messenger widget uses one reply, and so does each copilot draft or summary it writes for your team. Replies made on your own OpenAI, Anthropic, or OpenRouter key are not counted.",
      ],
    },
    {
      heading: "How to estimate your monthly cost",
      items: [
        {
          name: "1. Count your conversations",
          body: "Take the last three months of conversations from your help desk and use the monthly average. Note your busiest month separately.",
        },
        {
          name: "2. Estimate how many the AI could answer",
          body: "Sample 100 recent conversations and mark the ones your help center already answers. That share, applied to your volume, is a fair first guess at what the AI will handle. Repeat after you improve the articles.",
        },
        {
          name: "3. Estimate how many it would resolve",
          body: "Not every conversation the AI answers ends there. Some customers ask for a person. Use a cautious guess, then replace it with your real rate after a trial.",
        },
        {
          name: "4. Count replies per conversation",
          body: "If a tool charges per reply, look at how many messages your agents send in a typical simple conversation. AI conversations tend to be similar.",
        },
        {
          name: "5. Add agent assistance",
          body: "Estimate how many drafts and summaries your agents would use, or how many seats would need a copilot add-on.",
        },
        {
          name: "6. Add seats and the plan itself",
          body: "AI charges come on top of seats or the plan. Put both in the same column so you compare totals, not just AI fees.",
        },
      ],
    },
    {
      heading: "A worked example for a five-person team",
      body: [
        "These assumptions are illustrative, not a benchmark: five agents, 2,000 conversations a month, the AI answers 1,000 of them and resolves 500 without a person, it averages three replies per conversation it answers, and agents use 1,000 drafts or summaries. Prices are billed annually where the vendor offers it.",
      ],
      table: {
        columns: ["Setup", "Seats or plan", "AI charges", "Monthly total"],
        rows: [
          [
            "Intercom, $29 seat, with Fin",
            "$145 (5 × $29)",
            "$495 (500 outcomes × $0.99)",
            "$640",
          ],
          [
            "Help Scout Standard with Envoy, after the free period",
            "$125 (5 × $25)",
            "$375 (500 resolutions × $0.75)",
            "$500",
          ],
          [
            "Zendesk Suite Team",
            "$275 (5 × $55)",
            "$712.50 (25 included, 475 × $1.50 committed)",
            "$987.50",
          ],
          [
            "Featurebase, $29 seat, with Fibi",
            "$145 (5 × $29)",
            "$245 (500 resolutions × $0.49)",
            "$390",
          ],
          [
            "Kaneo Growth, billed yearly",
            "$32, unlimited members",
            "$0 (4,000 replies, within the 5,000 included)",
            "$32",
          ],
          [
            "Kaneo Growth, a busy month of 7,000 replies",
            "$32, unlimited members",
            "$20 (2,000 extra replies at $10 per 1,000)",
            "$52",
          ],
        ],
      },
    },
    {
      heading: "Reading the example fairly",
      body: [
        "The per-resolution tools charge on 500 resolutions. Kaneo charges on 4,000 replies, because it counts every answer and every draft. The comparison holds because the allowance is large, but a team with very long AI conversations or heavy drafting would use replies faster.",
        "The example leaves out agent-assist charges on the other tools, extra channels, and higher plans. It also leaves out the rest of the stack. Intercom, Help Scout and Zendesk do not include a public roadmap or a status page, so a team that needs those pays for another tool as well.",
        "Change the resolution count and the gap moves. If the AI resolves 800 conversations instead of 500, the Fin charge rises from $495 to $792, while an included allowance stays the same until you pass it.",
      ],
    },
    {
      heading: "What makes the bill jump",
      items: [
        {
          name: "The AI gets better",
          body: "With per-resolution pricing, improving your help center raises the bill, because the AI resolves more. That is a good problem, but budget for it.",
        },
        {
          name: "Seasonal spikes",
          body: "A launch, an outage or a billing change can double conversations for a week. Usage pricing passes that straight through.",
        },
        {
          name: "Spam and bots",
          body: "Automated messages to your widget can count as conversations. Check that spam is filtered before the AI answers.",
        },
        {
          name: "Free periods ending",
          body: "Some AI agents are free for new accounts for a while. Help Scout lists three months of free Envoy resolutions. Model the price after that period, not during it.",
        },
        {
          name: "Seats added for AI",
          body: "Per-seat copilots grow with every hire, including people who rarely use them.",
        },
      ],
    },
    {
      heading: "How to keep it under control",
      body: [
        "Set a cap. Help Scout lists an optional monthly spending cap for Envoy, and Kaneo Business has daily and monthly AI budgets configured in the Admin UI or through the REST API (with automatic draft-mode or handoff fallback). Know what happens when you reach the limit: whether the AI stops, keeps going and bills you, or passes conversations to your team.",
        "Measure quality next to cost. A cheap resolution that leaves the customer to write in again tomorrow is not cheap. Track how often AI conversations reopen or end in a handoff.",
        "Consider your own key. If a tool supports bringing your own model key, your AI costs follow the provider's token prices instead of the vendor's markup. That suits teams with high volume or a negotiated rate with a provider.",
      ],
    },
    {
      heading: "Where Kaneo fits",
      body: [
        "Every Kaneo plan includes AI replies: 1,000 a month on Starter ($10, or $8 billed yearly), 5,000 on Growth ($40, or $32 billed yearly) and 20,000 on Business ($120, or $96 billed yearly). Extra replies are $10 per 1,000 and do not expire. Included replies renew each billing month and do not roll over. There is no per-resolution fee and, from Growth up, no seat fee.",
        "Replies on your own OpenAI, Anthropic, or OpenRouter key are unlimited and not counted. When included replies run out, the assistant passes new conversations to your team until you buy more or connect a key, so no customer is left without an answer. Business adds AI budgets and AI analytics.",
      ],
    },
  ],
  faq: [
    {
      question: "What is the difference between a resolution and a reply?",
      answer:
        "A resolution is a whole conversation the AI finished without a person. A reply is one message. A single resolved conversation may take several replies, so prices per reply and per resolution are not directly comparable.",
    },
    {
      question: "Is per-resolution pricing a bad deal?",
      answer:
        "Not necessarily. You only pay when the AI does the job, which is fair. The drawback is that the bill is hard to predict, and it rises as the AI improves. Set a cap and model your busiest month.",
    },
    {
      question: "Should we bring our own model key?",
      answer:
        "If your volume is high or you already have an account with OpenAI, Anthropic, or OpenRouter, it is worth pricing. You then pay the provider for usage and manage that bill yourself. In Kaneo, replies on your own key are unlimited and not counted against the plan.",
    },
    {
      question: "What happens in Kaneo when included replies run out?",
      answer:
        "The assistant passes new conversations to your team. You can buy extra replies at $10 per 1,000, which do not expire, or connect your own model key.",
    },
    {
      question: "How do we test AI support costs before committing?",
      answer:
        "Run a trial on real conversations and record how many the AI answers and resolves. Then put those numbers into each vendor's pricing. Kaneo's paid plans start with a 14-day free trial, no credit card required.",
    },
  ],
  related: [
    { label: "Pricing", href: "/pricing" },
    { label: "AI assistant", href: "/product/ai" },
    { label: "Kaneo vs Intercom", href: "/intercom-alternative" },
    { label: "Kaneo vs Zendesk", href: "/zendesk-alternative" },
    {
      label: "Set up an AI support agent on your own docs",
      href: "/guides/ai-support-agent-on-your-own-docs",
    },
  ],
  updatedOn: "2026-12-01",
};
