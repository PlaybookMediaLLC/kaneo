import { brand } from "@kaneo/branding";
import type { BlogCategory } from "./types";

const all: BlogCategory[] = [
  {
    slug: "product",
    name: "Product",
    description:
      "How support, feedback, roadmaps, and verified releases work together in one workspace.",
  },
  {
    slug: "engineering",
    name: "Engineering",
    description:
      "Architecture notes on remote MCP approvals, multi-brand isolation, PostgreSQL RLS, and realtime sync.",
  },
  {
    slug: "research",
    name: "Research",
    description:
      "AI evaluation methodology, grounding guardrails, and honest pricing economics for customer support.",
  },
  {
    slug: "updates",
    name: "Updates",
    description: `Releases, changes, and announcements from ${brand.name}.`,
  },
  {
    slug: "evergreens",
    name: "Evergreens",
    description:
      "Longer essays on choosing, running, and paying for customer support software.",
  },
  {
    slug: "alternatives",
    name: "Alternatives",
    description:
      "Honest comparisons of customer support tools, pricing models, and AI billing structures.",
  },
];

export const categoryList = all;

export const categories: Record<string, BlogCategory> = Object.fromEntries(
  all.map((category) => [category.slug, category]),
);
