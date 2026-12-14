import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { getFeaturedPost, getPost, getPosts, getUsedCategories } from "./index";

const EXPECTED_SLUGS = [
  "why-support-and-product-belong-in-one-workspace",
  "eval-driven-ai-support-before-going-live",
  "remote-mcp-connectors-with-human-approvals",
  "flat-pricing-and-byok-vs-per-outcome-ai",
  "closing-the-loop-from-ticket-to-verified-release",
  "multi-brand-portals-without-workspace-leakage",
];

describe("blog posts", () => {
  it("loads all 6 reactivated MDX posts with valid metadata and existing images", () => {
    const posts = getPosts();
    expect(posts.length).toBeGreaterThanOrEqual(EXPECTED_SLUGS.length);

    for (const slug of EXPECTED_SLUGS) {
      const post = getPost(slug);
      expect(post, `missing blog post ${slug}`).toBeDefined();
      if (!post) continue;

      expect(post.title.length).toBeGreaterThan(10);
      expect(post.description.length).toBeGreaterThan(20);
      expect(post.excerpt.length).toBeGreaterThan(20);
      expect(post.toc.length).toBeGreaterThanOrEqual(3);
      expect(post.html).not.toMatch(/<h1\b/i);
      expect(post.readingTimeMinutes).toBeGreaterThanOrEqual(2);

      const imagePath = path.join(
        process.cwd(),
        "public",
        post.image.replace(/^\//, ""),
      );
      expect(
        fs.existsSync(imagePath),
        `missing image ${post.image} for ${slug}`,
      ).toBe(true);
    }
  });

  it("selects a featured post and exposes only populated categories", () => {
    const featured = getFeaturedPost();
    expect(featured).toBeDefined();
    expect(featured?.featured).toBe(true);

    const used = getUsedCategories();
    expect(used.length).toBeGreaterThanOrEqual(3);
  });
});
