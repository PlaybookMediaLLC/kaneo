import { describe, expect, it } from "vite-plus/test";
import { alternativePath, comparisonList, comparisons } from "./comparisons";
import {
  connectorBySlug,
  connectorCategories,
  connectorList,
  connectorPath,
} from "./connectors";
import { guides } from "./guides";
import { integrationGroups } from "./integrations";
import { solutionPath, solutions } from "./solutions";

describe("connector catalog", () => {
  it("lists at least 35 connectors with unique slugs and valid lookup map", () => {
    expect(connectorList.length).toBeGreaterThanOrEqual(35);
    const slugs = connectorList.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).not.toContain("helpdesk");
    expect(Object.keys(connectorBySlug).length).toBe(connectorList.length);
  });

  it("covers every integration in lib/integrations.ts plus Custom MCP", () => {
    const names = new Set(connectorList.map((c) => c.name.toLowerCase()));
    const slugs = new Set(connectorList.map((c) => c.slug));
    const expectedSlugFor: Record<string, string> = {
      monday: "monday",
      mcp: "mcp-server",
      "rest api": "rest-api",
      "microsoft teams": "microsoft-teams",
      "azure devops": "azure-devops",
    };

    for (const group of integrationGroups) {
      for (const item of group.items) {
        const key = item.toLowerCase();
        const matched =
          names.has(key) ||
          slugs.has(expectedSlugFor[key] ?? key.replace(/[^a-z0-9]+/g, "-"));
        expect(matched, `Missing connector for ${item}`).toBe(true);
      }
    }

    for (const required of [
      "custom-mcp",
      "bitbucket",
      "csv-importers",
      "gmail-microsoft-365",
      "zendesk",
      "intercom",
      "salesforce",
      "hubspot",
      "freshdesk",
    ]) {
      expect(connectorBySlug[required], `Missing ${required}`).toBeDefined();
    }
  });

  it("validates every connector's fields, docsHref, and 6 related slugs", () => {
    const validCategories = new Set<string>(connectorCategories);

    for (const connector of connectorList) {
      expect(validCategories.has(connector.category)).toBe(true);
      expect(connectorPath(connector.slug)).toBe(
        `/integrations/${connector.slug}`,
      );
      expect(connector.tagline.trim().length).toBeGreaterThan(10);
      expect(connector.overview.trim().length).toBeGreaterThan(20);
      expect(connector.capabilities.length).toBeGreaterThanOrEqual(3);
      expect(connector.howItWorks.length).toBeGreaterThanOrEqual(3);
      expect(connector.mcpNote.trim().length).toBeGreaterThan(15);
      expect(["/docs", "/api-reference"]).toContain(connector.docsHref);

      expect(connector.relatedSlugs.length).toBe(6);
      expect(new Set(connector.relatedSlugs).size).toBe(6);
      for (const rel of connector.relatedSlugs) {
        expect(rel).not.toBe(connector.slug);
        expect(
          connectorBySlug[rel],
          `${connector.slug} references missing related slug ${rel}`,
        ).toBeDefined();
      }
    }
  });
});

describe("solutions expansion", () => {
  it("preserves all 4 original solutions and adds enterprise, ecommerce, and fintech", () => {
    const ids = solutions.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const required of [
      "saas",
      "product",
      "agencies",
      "developer-tools",
      "enterprise",
      "ecommerce",
      "fintech",
    ]) {
      expect(ids).toContain(required);
      expect(solutionPath(required)).toBe(`/solutions/${required}`);
    }
  });

  it("gives every solution a valid guide link, story, bullets, metrics, and FAQs", () => {
    for (const solution of solutions) {
      const guideSlug = solution.href.replace(/^\/guides\//, "");
      expect(
        guides[guideSlug],
        `${solution.id} points to missing guide ${solution.href}`,
      ).toBeDefined();
      expect(solution.story.length).toBeGreaterThanOrEqual(2);
      expect(solution.bullets.length).toBeGreaterThanOrEqual(3);
      expect(solution.metrics.length).toBeGreaterThanOrEqual(3);
      expect(solution.faq.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("fin comparison", () => {
  it("registers /fin-alternative with valid related comparisons and guide links", () => {
    const fin = comparisons.fin;
    expect(fin).toBeDefined();
    expect(comparisonList.some((c) => c.slug === "fin")).toBe(true);
    expect(alternativePath(fin.slug)).toBe("/fin-alternative");
    expect(fin.rows.length).toBeGreaterThanOrEqual(7);
    expect(fin.reasons.length).toBe(3);
    expect(fin.faq.length).toBeGreaterThanOrEqual(4);
    for (const rel of fin.related) {
      expect(
        comparisons[rel],
        `Missing related comparison ${rel}`,
      ).toBeDefined();
    }
    for (const guide of fin.guides ?? []) {
      const slug = guide.href.replace(/^\/guides\//, "");
      expect(guides[slug], `Missing guide ${guide.href}`).toBeDefined();
    }
  });
});
