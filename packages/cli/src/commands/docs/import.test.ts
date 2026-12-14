import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Result } from "effect";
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
import { runDocsImport } from "./import.js";

const tempDirs: string[] = [];

function createDocsFixture(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cli-docs-import-"));
  tempDirs.push(dir);
  mkdirSync(path.join(dir, "guides"), { recursive: true });
  writeFileSync(
    path.join(dir, "guides", "existing.md"),
    "# Existing Article\n\nUpdated body content.\n",
  );
  writeFileSync(
    path.join(dir, "guides", "brand-new.md"),
    "---\ntitle: Brand New\ndescription: Short summary\n---\n\nFresh content.\n",
  );
  writeFileSync(path.join(dir, "notes.txt"), "Plain text knowledge note.");
  writeFileSync(path.join(dir, "empty.md"), "   \n");
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function run(respond: Responder, options: Parameters<typeof runDocsImport>[0]) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput("json");
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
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
      runDocsImport(options).pipe(
        Effect.provide(
          Layer.mergeAll(api, session, output.layer, NodeServices.layer),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

describe("docs import", () => {
  it("supports help-center create, update, skip, and publish", async () => {
    const dir = createDocsFixture();
    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_1/help-center/categories"
        ) {
          return json({ categories: [], nextOffset: null });
        }
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_1/help-center/articles"
        ) {
          return json({
            articles: [
              { id: "art_existing", slug: "existing", title: "Old Title" },
            ],
            nextCursor: null,
            hasMore: false,
          });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_1/help-center/categories"
        ) {
          const body = req.body as { name: string; slug: string };
          return json({ id: "cat_guides", name: body.name, slug: body.slug });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_1/help-center/articles"
        ) {
          const body = req.body as { title: string; slug: string };
          return json({
            id: `art_${body.slug}`,
            title: body.title,
            slug: body.slug,
          });
        }
        if (
          req.method === "PATCH" &&
          pathname.startsWith("/api/quills/ws_1/help-center/articles/")
        ) {
          const id = pathname.split("/").pop()!;
          return json({ id, title: "Updated", slug: id });
        }
        return json({ message: "not found" }, 404);
      },
      {
        dir,
        target: "help-center",
        publish: true,
        dryRun: false,
        ndjson: false,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.mode).toBe("apply");
    expect(parsed.categoriesCreated).toBe(1);
    expect(parsed.create).toHaveLength(2);
    expect(parsed.update).toHaveLength(1);
    expect(parsed.skip).toHaveLength(1);

    const existingPatch = recorded.find(
      (r) =>
        r.method === "PATCH" &&
        new URL(r.url).pathname ===
          "/api/quills/ws_1/help-center/articles/art_existing",
    );
    expect((existingPatch?.body as { published?: boolean })?.published).toBe(
      true,
    );
  });

  it("performs zero writes on --dry-run and supports --ndjson", async () => {
    const dir = createDocsFixture();
    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (pathname.endsWith("/categories")) {
          return json({ categories: [], nextOffset: null });
        }
        if (pathname.endsWith("/articles")) {
          return json({ articles: [], nextCursor: null, hasMore: false });
        }
        return json({ message: "unexpected" }, 500);
      },
      {
        dir,
        target: "help-center",
        publish: false,
        dryRun: true,
        ndjson: true,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    expect(recorded.filter((r) => r.method !== "GET")).toEqual([]);
    const lines = output.stdout
      .join("")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(4);
    expect(
      lines.filter((l: { action: string }) => l.action === "skip"),
    ).toHaveLength(1);
  });

  it("uploads markdown and text files to knowledge target", async () => {
    const dir = createDocsFixture();
    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_1/assistant/documents"
        ) {
          const body = req.body as {
            title: string;
            fileName: string;
            mimeType: string;
          };
          return json({
            id: `doc_${body.fileName}`,
            title: body.title,
            fileName: body.fileName,
            mimeType: body.mimeType,
          });
        }
        return json({ message: "not found" }, 404);
      },
      {
        dir,
        target: "knowledge",
        publish: false,
        dryRun: false,
        ndjson: false,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.target).toBe("knowledge");
    expect(parsed.uploaded).toBe(3);
    expect(parsed.skipped).toBe(1);
    expect(recorded).toHaveLength(3);
  });

  it("assigns categoryId when an existing category matches by name with a different slug", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "cli-docs-import-cat-"));
    tempDirs.push(dir);
    mkdirSync(path.join(dir, "getting-started"), { recursive: true });
    writeFileSync(
      path.join(dir, "getting-started", "welcome.md"),
      "# Welcome\n\nHello from Getting Started.\n",
    );

    const { recorded, output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_1/help-center/categories"
        ) {
          return json({
            categories: [
              { id: "cat_1", name: "Getting Started", slug: "intro" },
            ],
            nextOffset: null,
          });
        }
        if (
          req.method === "GET" &&
          pathname === "/api/quills/ws_1/help-center/articles"
        ) {
          return json({ articles: [], nextCursor: null, hasMore: false });
        }
        if (
          req.method === "POST" &&
          pathname === "/api/quills/ws_1/help-center/articles"
        ) {
          const body = req.body as {
            title: string;
            slug: string;
            categoryId?: string;
          };
          return json({
            id: `art_${body.slug}`,
            title: body.title,
            slug: body.slug,
          });
        }
        return json({ message: "unexpected" }, 500);
      },
      {
        dir,
        target: "help-center",
        publish: false,
        dryRun: false,
        ndjson: false,
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.categoriesCreated).toBe(0);
    expect(parsed.create).toHaveLength(1);

    const createArticleReq = recorded.find(
      (r) =>
        r.method === "POST" &&
        new URL(r.url).pathname === "/api/quills/ws_1/help-center/articles",
    );
    expect(
      (createArticleReq?.body as { categoryId?: string })?.categoryId,
    ).toBe("cat_1");
  });

  it("fails cleanly when directory does not exist", async () => {
    const { result } = run(() => json({}), {
      dir: "/nonexistent/path/to/docs",
      target: "help-center",
      publish: false,
      dryRun: true,
      ndjson: false,
    });

    const outcome = await result;
    expect(Result.isFailure(outcome)).toBe(true);
    if (Result.isFailure(outcome)) {
      expect(outcome.failure._tag).toBe("InvalidArgument");
    }
  });
});
