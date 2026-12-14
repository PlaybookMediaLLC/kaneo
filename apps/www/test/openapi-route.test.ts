import { describe, expect, it } from "vite-plus/test";
import { GET } from "../app/openapi.json/route";

describe("GET /openapi.json", () => {
  it("returns minified OpenAPI JSON with Cache-Control: no-store", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = await response.text();
    expect(body).not.toContain("\n  ");
    const parsed = JSON.parse(body) as {
      openapi?: string;
      paths?: Record<string, unknown>;
    };
    expect(parsed.openapi).toBeDefined();
    expect(Object.keys(parsed.paths ?? {}).length).toBeGreaterThan(100);
  });
});
