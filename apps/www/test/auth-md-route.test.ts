import { brand } from "@kaneo/branding";
import { describe, expect, it } from "vite-plus/test";
import { GET } from "../app/auth.md/route";

describe("GET /auth.md", () => {
  it("uses the grammatically correct indefinite article before the brand name", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    const body = await response.text();
    const expectedArticle = /^[aeiou]/i.test(brand.name) ? "an" : "a";
    expect(body).toContain(
      `authenticate against ${expectedArticle} ${brand.name} workspace.`,
    );
    expect(body).toContain(
      `acting on behalf of ${expectedArticle} ${brand.name} workspace`,
    );
    expect(body).not.toMatch(/\ba [aeiou]/i);
  });
});
