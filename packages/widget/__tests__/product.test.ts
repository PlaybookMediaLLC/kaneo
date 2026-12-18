import { it, expect, vi } from "vite-plus/test";
import { initOptionsSchema } from "../src/core/options";
import { createApi } from "../src/adapter/api";
import { accentStyle } from "../src/adapter/use-product";
it("accepts stable product slugs and rejects invalid product paths", () => {
  const init = {
    workspace: "acme",
    instanceUrl: "https://example.org",
    product: "app-2",
  };
  expect(initOptionsSchema.parse(init)).toMatchObject(init);
  for (const product of ["", 42, "bad/path", "a--b", "ab?x=y", "x".repeat(49)])
    expect(initOptionsSchema.safeParse({ ...init, product }).success).toBe(
      false,
    );
  expect(accentStyle("#ffffff")["--qb-on-active"]).toBe("#000");
  expect(accentStyle("#111111")["--qb-on-active"]).toBe("#fff");
});
it("sends the product on history, counts and new requests, leaving replies alone", async () => {
  const calls: Array<[string, unknown]> = [];
  const transport = vi.fn(
    async (url: RequestInfo | URL, opts?: RequestInit) => {
      calls.push([
        String(url),
        opts?.body ? JSON.parse(String(opts.body)) : null,
      ]);
      return Response.json({});
    },
  );
  const api = createApi("https://example.org/acme", transport, {
    product: "shots",
    widgetProxied: true,
  });
  await api.request("GET", "/widget/conversations?limit=30");
  await api.request("GET", "/widget/unread");
  await api.request("POST", "/widget/conversations", { content: "test" });
  await api.request("POST", "/widget/conversations/abc/messages", {
    content: "again",
  });
  expect(calls).toEqual([
    ["https://example.org/acme/conversations?limit=30&product=shots", null],
    ["https://example.org/acme/unread?product=shots", null],
    [
      "https://example.org/acme/conversations",
      { product: "shots", content: "test" },
    ],
    [
      "https://example.org/acme/conversations/abc/messages",
      { content: "again" },
    ],
  ]);
});
