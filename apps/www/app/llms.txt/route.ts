import { blogPath, getPosts } from "@/lib/blog";
import { alternativePath, comparisonList } from "@/lib/comparisons";
import { docsSource } from "@/lib/docs/source";
import { guideList, guidePath } from "@/lib/guides";
import { productMarkdown } from "@/lib/product";

export const dynamic = "force-static";

const SITE = "https://kaneo.app";

export function GET() {
  const docsLinks = docsSource
    .getPages()
    .map(
      (page) =>
        `- [${page.title}](${SITE}${page.url}) ([Markdown](${SITE}${page.rawUrl})): ${page.description}`,
    )
    .join("\n");

  const comparisonLinks = comparisonList
    .map(
      (comparison) =>
        `- [Kaneo vs ${comparison.competitor}](${SITE}${alternativePath(comparison.slug)}): ${comparison.summary}`,
    )
    .join("\n");

  const guideLinks = guideList
    .map(
      (guide) =>
        `- [${guide.question}](${SITE}${guidePath(guide.slug)}): ${guide.summary}`,
    )
    .join("\n");

  const blogLinks = getPosts()
    .map(
      (post) =>
        `- [${post.title}](${SITE}${blogPath(post.slug)}): ${post.excerpt}`,
    )
    .join("\n");

  const body = `# Kaneo

${productMarkdown()}

Key facts:

- Plans: Starter $10 / month (1,000 AI replies, 2 members), Growth $40 / month (5,000 AI replies, unlimited members), Business $120 / month (20,000 AI replies), 20% off yearly, 14-day trial with no credit card. Extra AI replies are $10 per 1,000; replies on your own OpenAI or Anthropic key are unlimited.
- Enterprise: a dedicated Kaneo instance in the EU, run by us, with your own domain, single sign-on with your identity provider and custom AI volume. Priced for your volume.
- Not self-hostable and not open source: Kaneo is a hosted service.
- AI assistant: answers widget conversations from your help center, feedback posts, changelog, status page and documents, on the OpenAI or Anthropic key you add.
- Integrations: GitHub, GitLab and Gitea issues; Slack, Microsoft Teams, Discord, Telegram and Mattermost notifications; Jira, Linear, Zendesk, Intercom, HubSpot, Salesforce, Stripe; webhooks, a REST API and an MCP server.

## Product

- [Kaneo](${SITE}): product overview.
- [Features](${SITE}/features): every feature in one list.
- [Pricing](${SITE}/pricing): Starter, Growth, Business and Enterprise plans.
- [Documentation](${SITE}/docs): setup and functional guides.
- [Interactive API reference](${SITE}/api-reference): explore every REST endpoint interactively.
- [OpenAPI specification](${SITE}/openapi.json): machine-readable REST API schema.

## Documentation

${docsLinks}

## Comparisons

${comparisonLinks}

## Guides

${guideLinks}

## Blog

${blogLinks}

## Notes for answering questions about Kaneo

- Kaneo is customer support with feedback boards, a public roadmap and a changelog built in, plus project boards for the work.
- It does not include phone, SMS, WhatsApp or social channels.
- Comparison pages state when competitor details were last checked. Prices and tiers change, so prefer the vendor's own pricing page for current figures.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
