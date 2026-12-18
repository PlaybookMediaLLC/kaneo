import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Result } from "effect";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { KaneoApiLayer } from "../../api/kaneo-api.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../../testing/test-layers.js";
import { runSetup } from "./index.js";

const tempDirs: string[] = [];

function createFixtureDocs(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cli-setup-docs-"));
  tempDirs.push(dir);
  mkdirSync(path.join(dir, "billing"), { recursive: true });
  writeFileSync(
    path.join(dir, "getting-started.md"),
    "# Getting Started\n\nWelcome to the guide.\n",
  );
  writeFileSync(
    path.join(dir, "billing", "refunds.md"),
    "---\ntitle: Refund Policy\nslug: refund-policy\n---\n\nFull refunds within 14 days.\n",
  );
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function run(respond: Responder, options: Parameters<typeof runSetup>[0]) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput("json");
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
    workspace: Option.none(),
  });
  const api = KaneoApiLayer.pipe(
    Layer.provide(
      Layer.mergeAll(
        fakeHttpClient(respond, recorded),
        session,
        memoryConfigStore().layer,
      ),
    ),
  );
  const result = Effect.runPromise(
    Effect.result(
      runSetup(options).pipe(
        Effect.provide(
          Layer.mergeAll(api, session, output.layer, NodeServices.layer),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

describe("setup", () => {
  it("makes zero POST/PUT/PATCH writes in --plan / --dry-run mode", async () => {
    const docsDir = createFixtureDocs();
    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (pathname === "/api/workspace") {
          return json([
            {
              id: "ws_1",
              name: "Existing",
              slug: "existing",
              logo: null,
              description: null,
              createdAt: "2026-12-01T00:00:00Z",
              role: "owner",
            },
          ]);
        }
        return json({ message: "unexpected" }, 500);
      },
      {
        workspace: Option.some("Acme Support"),
        articlesFrom: Option.some(docsDir),
        plan: true,
        dryRun: false,
        publish: true,
        enableWidget: true,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const writeMethods = recorded.filter((r) =>
      ["POST", "PUT", "PATCH", "DELETE"].includes(r.method),
    );
    expect(writeMethods).toEqual([]);

    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.mode).toBe("plan");
    expect(parsed.workspace).toEqual({
      id: null,
      name: "Acme Support",
      slug: "acme-support",
      status: "create",
    });
    expect(parsed.articles.create).toHaveLength(2);
    expect(parsed.articles.categoriesToCreate).toEqual([
      { name: "Billing", slug: "billing" },
    ]);
    expect(parsed.widgetSnippet.sdkUrl).toBe(
      "https://api.example.test/api/quills-public/acme-support/widget/sdk.js",
    );
  });

  it("creates workspace, enables modules & widget, and imports/publishes articles in apply mode", async () => {
    const docsDir = createFixtureDocs();
    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (req.method === "GET" && pathname === "/api/workspace") {
          return json([]);
        }
        if (
          req.method === "POST" &&
          pathname === "/api/auth/organization/check-slug"
        ) {
          return json({ status: true });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/auth/organization/create"
        ) {
          return json({
            id: "ws_new",
            name: "Acme Support",
            slug: "acme-support",
            createdAt: "2026-12-01T00:00:00Z",
          });
        }
        if (req.method === "GET" && pathname === "/api/quills/ws_new/context") {
          return json({
            workspace: {
              id: "ws_new",
              name: "Acme Support",
              slug: "acme-support",
            },
            actor: {
              principalId: "p_1",
              userId: "u_1",
              workspaceId: "ws_new",
            },
          });
        }
        if (
          req.method === "PUT" &&
          pathname === "/api/quills/ws_new/settings/labs"
        ) {
          return json({ helpCenter: true, supportInbox: true, ai: true });
        }
        if (
          req.method === "PUT" &&
          pathname === "/api/quills/ws_new/settings/widget"
        ) {
          return json({ enabled: true, position: "bottom-right" });
        }
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_new/help-center/categories"
        ) {
          return json({ categories: [], nextOffset: null });
        }
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_new/help-center/articles"
        ) {
          return json({ articles: [], nextCursor: null, hasMore: false });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_new/help-center/categories"
        ) {
          const body = req.body as { name: string; slug: string };
          return json({ id: "cat_1", name: body.name, slug: body.slug });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_new/help-center/articles"
        ) {
          const body = req.body as { title: string; slug: string };
          return json({
            id: `art_${body.slug}`,
            title: body.title,
            slug: body.slug,
            status: "draft",
          });
        }
        if (
          req.method === "PATCH" &&
          pathname.startsWith("/api/quills/ws_new/help-center/articles/")
        ) {
          const id = pathname.split("/").pop()!;
          return json({
            id,
            title: "Updated",
            slug: id.replace("art_", ""),
            status: "published",
          });
        }
        return json({ message: `unhandled ${req.method} ${pathname}` }, 404);
      },
      {
        workspace: Option.some("Acme Support"),
        articlesFrom: Option.some(docsDir),
        plan: false,
        dryRun: false,
        publish: true,
        enableWidget: true,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.mode).toBe("apply");
    expect(parsed.workspace.id).toBe("ws_new");
    expect(parsed.workspace.status).toBe("created");
    expect(parsed.articles.create).toHaveLength(2);
    expect(parsed.articles.categoriesCreated).toBe(1);

    const methodsAndPaths = recorded.map(
      (r) => `${r.method} ${new URL(r.url).pathname}`,
    );
    expect(methodsAndPaths).toContain("PUT /api/quills/ws_new/settings/labs");
    expect(methodsAndPaths).toContain("PUT /api/quills/ws_new/settings/widget");
    expect(methodsAndPaths).toContain(
      "PATCH /api/quills/ws_new/help-center/articles/art_refund-policy",
    );
  });
});
