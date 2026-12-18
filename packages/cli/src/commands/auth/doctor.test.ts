import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Result } from "effect";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { KaneoApiLayer } from "../../api/kaneo-api.js";
import { REQUIRED_OPERATIONS } from "../../doctor/required-operations.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../../testing/test-layers.js";
import { runAuthDoctor } from "./doctor.js";

const SECRET_TOKEN = "Bearer_secret_tok_do_not_leak_999";

function buildFullOpenApiDoc() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const op of REQUIRED_OPERATIONS) {
    paths[op.path] ??= {};
    paths[op.path]![op.method.toLowerCase()] = {};
  }
  return { openapi: "3.1.0", paths };
}

function run(respond: Responder, mode: "json" | "human" = "json") {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput(mode);
  const store = memoryConfigStore();
  const http = fakeHttpClient(respond, recorded);
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
    token: SECRET_TOKEN,
    tokenSource: "flag",
  });
  const api = KaneoApiLayer.pipe(
    Layer.provide(Layer.mergeAll(http, session, store.layer)),
  );
  const result = Effect.runPromise(
    Effect.result(
      runAuthDoctor().pipe(
        Effect.provide(
          Layer.mergeAll(
            api,
            http,
            session,
            store.layer,
            output.layer,
            NodeServices.layer,
          ),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

afterEach(() => {
  process.exitCode = 0;
});

describe("auth doctor", () => {
  it("checks health, OpenAPI, auth, workspace context, and modules with zero credential leaks", async () => {
    const openapiDoc = buildFullOpenApiDoc();
    const { output, result } = run((req) => {
      const path = new URL(req.url).pathname;
      if (path === "/api/health") return json({ ok: true });
      if (path === "/api/openapi") return json(openapiDoc);
      if (path === "/api/user/me") {
        return json({
          id: "u_1",
          name: "Ada",
          email: "ada@example.test",
          image: null,
          role: "owner",
        });
      }
      if (path === "/api/quills/ws_1/context") {
        return json({
          workspace: { id: "ws_1", name: "Acme", slug: "acme" },
          actor: { principalId: "p_1", userId: "u_1", workspaceId: "ws_1" },
        });
      }
      if (path === "/api/quills/ws_1/settings") {
        return json({
          name: "Acme",
          slug: "acme",
          modules: {
            feedback: true,
            helpCenter: true,
            supportInbox: true,
            ai: true,
          },
          areas: ["portal", "widget", "labs"],
        });
      }
      return json({ message: "not found" }, 404);
    });

    expect(Result.isSuccess(await result)).toBe(true);
    const stdout = output.stdout.join("");
    expect(stdout).not.toContain(SECRET_TOKEN);

    const parsed = JSON.parse(stdout);
    expect(parsed.ok).toBe(true);
    expect(parsed.workspaceId).toBe("ws_1");
    expect(parsed.checks.map((c: { name: string }) => c.name)).toEqual([
      "config",
      "server",
      "compatibility",
      "auth",
      "quillsContext",
      "quillsModules",
    ]);
    expect(parsed.checks.every((c: { ok: boolean }) => c.ok)).toBe(true);
    expect(process.exitCode ?? 0).toBe(0);
  });

  it("sets non-zero exit code when workspace context fails", async () => {
    const openapiDoc = buildFullOpenApiDoc();
    const { output, result } = run((req) => {
      const path = new URL(req.url).pathname;
      if (path === "/api/health") return json({ ok: true });
      if (path === "/api/openapi") return json(openapiDoc);
      if (path === "/api/user/me") {
        return json({
          id: "u_1",
          name: "Ada",
          email: "ada@example.test",
          image: null,
          role: "owner",
        });
      }
      if (path === "/api/quills/ws_1/context") {
        return json({ message: "Forbidden" }, 403);
      }
      return json({ message: "not found" }, 404);
    });

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.ok).toBe(false);
    expect(process.exitCode).toBe(1);
  });
});
