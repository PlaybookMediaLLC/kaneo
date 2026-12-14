import { canny } from "./canny";
import { chatwoot } from "./chatwoot";
import { crisp } from "./crisp";
import { featurebase } from "./featurebase";
import { fin } from "./fin";
import { freshdesk } from "./freshdesk";
import { front } from "./front";
import { gorgias } from "./gorgias";
import { helpScout } from "./help-scout";
import { intercom } from "./intercom";
import type { Comparison } from "./types";
import { zendesk } from "./zendesk";

export type { Cell, Comparison } from "./types";
export { alternativePath } from "./types";

// Support and feedback tools. The project-management comparisons that used to be listed
// here are retired; their files remain unlisted and lib/redirects.ts moves their URLs on.
const all: Comparison[] = [
  fin,
  intercom,
  zendesk,
  helpScout,
  front,
  freshdesk,
  crisp,
  gorgias,
  canny,
  featurebase,
  chatwoot,
];

export const comparisonList = all;

export const comparisons: Record<string, Comparison> = Object.fromEntries(
  all.map((comparison) => [comparison.slug, comparison]),
);

export function getComparison(slug: string) {
  return comparisons[slug];
}

export const comparisonSlugs = all.map((comparison) => comparison.slug);
