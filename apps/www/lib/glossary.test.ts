import { describe, expect, it } from "vite-plus/test";
import {
  getGlossaryTerm,
  glossaryCategories,
  glossaryPath,
  glossaryTerms,
} from "./glossary";

describe("glossary", () => {
  it("contains 48 unique, complete terms spanning all categories", () => {
    expect(glossaryTerms).toHaveLength(48);

    const slugs = new Set<string>();
    const titles = new Set<string>();

    for (const entry of glossaryTerms) {
      expect(slugs.has(entry.slug), `duplicate slug ${entry.slug}`).toBe(false);
      expect(titles.has(entry.term), `duplicate title ${entry.term}`).toBe(
        false,
      );
      slugs.add(entry.slug);
      titles.add(entry.term);

      expect(glossaryCategories).toContain(entry.category);
      expect(entry.shortDefinition.trim().length).toBeGreaterThan(30);
      expect(entry.deepDive.length).toBeGreaterThanOrEqual(2);
      expect(entry.whyItMatters.trim().length).toBeGreaterThan(30);
      expect(entry.howPlatformHandlesIt.trim().length).toBeGreaterThan(30);
      expect(entry.learnMoreHref.startsWith("/")).toBe(true);
      expect(glossaryPath(entry.slug)).toBe(`/glossary/${entry.slug}`);
      expect(getGlossaryTerm(entry.slug)).toBe(entry);
    }
  });

  it("resolves every relatedSlug without self-references or duplicates", () => {
    for (const entry of glossaryTerms) {
      expect(entry.relatedSlugs.length).toBeGreaterThanOrEqual(3);
      expect(new Set(entry.relatedSlugs).size).toBe(entry.relatedSlugs.length);
      for (const related of entry.relatedSlugs) {
        expect(related).not.toBe(entry.slug);
        expect(
          getGlossaryTerm(related),
          `unknown relatedSlug "${related}" on "${entry.slug}"`,
        ).toBeDefined();
      }
    }
  });
});
