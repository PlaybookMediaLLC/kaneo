import { allBlueprintSections } from "@/lib/blueprint";
import {
  blogCategoryPath,
  blogPath,
  getPosts,
  getUsedCategories,
} from "@/lib/blog";
import { alternativePath, comparisonList } from "@/lib/comparisons";
import { connectorList, connectorPath } from "@/lib/connectors";
import { customerStories } from "@/lib/customers";
import { productPages, productPath } from "@/lib/features";
import { glossaryPath, glossaryTerms } from "@/lib/glossary";
import { guideList, guidePath } from "@/lib/guides";
import { researchEssays } from "@/lib/research";
import { solutionPath, solutions } from "@/lib/solutions";
import { productUpdates } from "@/lib/updates";

export const dynamic = "force-static";

const SITE = "https://kaneo.app";

type Entry = { path: string; lastmod?: string };

const staticEntries: Entry[] = [
  { path: "/" },
  { path: "/pricing" },
  { path: "/roi-calculator" },
  { path: "/demo" },
  { path: "/contact-sales" },
  { path: "/startups" },
  { path: "/security" },
  { path: "/features" },
  { path: "/customer-agent" },
  { path: "/capabilities" },
  { path: "/product/train" },
  { path: "/product/testing" },
  { path: "/product/analyze" },
  { path: "/product/procedures" },
  { path: "/product/operator" },
  { path: "/product/service" },
  { path: "/ai-engine" },
  { path: "/ai-models" },
  { path: "/api-platform" },
  { path: "/cli" },
  { path: "/ai-instructions" },
  { path: "/channels" },
  { path: "/channels/live-chat" },
  { path: "/channels/email" },
  { path: "/channels/voice" },
  { path: "/channels/social" },
  { path: "/channels/slack" },
  { path: "/channels/github" },
  { path: "/integrations" },
  { path: "/integrations/helpdesk" },
  { path: "/customers" },
  { path: "/blueprint" },
  { path: "/updates" },
  { path: "/research" },
  { path: "/learn" },
  { path: "/guides" },
  { path: "/glossary" },
  { path: "/alternatives" },
  { path: "/about" },
  { path: "/careers" },
  { path: "/deployment-services" },
  { path: "/press" },
  { path: "/support" },
  { path: "/site-map" },
  { path: "/privacy" },
  { path: "/terms" },
];

export function GET() {
  const entries: Entry[] = [
    ...staticEntries,
    ...(getPosts().length > 0 ? [{ path: "/blog" }] : []),
    ...productPages.map((page) => ({ path: productPath(page.slug) })),
    ...solutions.map((solution) => ({ path: solutionPath(solution.id) })),
    ...comparisonList.map((comparison) => ({
      path: alternativePath(comparison.slug),
    })),
    ...connectorList.map((connector) => ({
      path: connectorPath(connector.slug),
    })),
    ...customerStories.map((story) => ({
      path: `/customers/${story.slug}`,
    })),
    ...allBlueprintSections.map((section) => ({
      path: `/blueprint/${section.chapterSlug}/${section.slug}`,
    })),
    ...productUpdates.map((update) => ({
      path: `/updates/${update.slug}`,
      lastmod: update.date,
    })),
    ...researchEssays.map((essay) => ({
      path: `/research/${essay.slug}`,
      lastmod: essay.date,
    })),
    ...glossaryTerms.map((term) => ({
      path: glossaryPath(term.slug),
    })),
    ...guideList.map((guide) => ({
      path: guidePath(guide.slug),
      lastmod: guide.updatedOn,
    })),
    ...getUsedCategories().map((category) => ({
      path: blogCategoryPath(category.slug),
    })),
    ...getPosts().map((post) => ({
      path: blogPath(post.slug),
      lastmod: post.updatedOn ?? post.date,
    })),
  ];

  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${SITE}${entry.path}</loc>${entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ""}
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
