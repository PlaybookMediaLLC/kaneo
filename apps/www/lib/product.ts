import { brand } from "@kaneo/branding";
import { home } from "@/lib/home";
import { tiers, trial } from "@/lib/pricing";

export const appStoreUrl = brand.appStoreUrl;

// Product facts for the text exports (llms.txt). apps/www owns them: the shared i18n catalogue
// describes the upstream project management app, which is open source and self-hostable.
const answers = [
  {
    question: "How much does Kaneo cost?",
    answer: `${tiers
      .filter((tier) => tier.price)
      .map(
        (tier) =>
          `${tier.name} is $${tier.price?.monthly} a month ($${tier.price?.annual} billed yearly) with ${tier.aiReplies} AI replies`,
      )
      .join(
        "; ",
      )}. Enterprise is priced for your volume. Extra AI replies are $10 per 1,000, replies on your own model key are unlimited, and every paid plan starts with a ${trial}.`,
    href: "/pricing",
  },
  {
    question: "Is single sign-on included?",
    answer:
      "Cloud workspaces sign in with email codes, Google, GitHub or Discord. Single sign-on with your own identity provider comes with Enterprise.",
    href: "/pricing#enterprise",
  },
  {
    question: "Which AI model does the assistant use?",
    answer:
      "Plans include AI replies we provide. You can also connect your own OpenAI, Anthropic, or OpenRouter key in the Admin UI or through the REST API, and replies on it are unlimited and not counted.",
    href: "/product/ai",
  },
  {
    question: "Can Kaneo be self-hosted?",
    answer:
      "No. Kaneo runs as a cloud service, or as a dedicated Enterprise instance that we run for you in the EU.",
    href: "/pricing",
  },
];

export function productMarkdown() {
  return `${home.hero.description}\n\n${answers
    .map(
      ({ question, answer, href }) =>
        `### ${question}\n\n${answer}\n\n[Read more](${new URL(href, "https://kaneo.app")})`,
    )
    .join("\n\n")}`;
}
