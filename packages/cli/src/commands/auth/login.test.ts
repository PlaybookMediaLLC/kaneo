import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Redacted, Result } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { KaneoApiLayer } from "../../api/kaneo-api.js";
import { Desktop } from "../../services/desktop.js";
import { DeviceAuth } from "../../services/device-auth.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../../testing/test-layers.js";
import { runAuthLogin } from "./login.js";

const SECRET_TOKEN = "albus_live_token_9876543210abcdef";

function run(
  respond: Responder,
  tokenValue: string,
  mode: "json" | "human" = "json",
) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput(mode);
  const store = memoryConfigStore();
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
    credentials: Option.none(),
    workspace: Option.none(),
  });
  const api = KaneoApiLayer.pipe(
    Layer.provide(
      Layer.mergeAll(fakeHttpClient(respond, recorded), session, store.layer),
    ),
  );
  const desktop = Layer.succeed(Desktop, {
    openUrl: () => Effect.succeed(false),
    copy: () => Effect.succeed(false),
  });
  const deviceAuth = Layer.succeed(DeviceAuth, {
    requestCode: () => Effect.die("unexpected device flow"),
    poll: () => Effect.die("unexpected device poll"),
  });
  const result = Effect.runPromise(
    Effect.result(
      runAuthLogin({
        browser: false,
        token: Option.some(Redacted.make(tokenValue)),
      }).pipe(
        Effect.provide(
          Layer.mergeAll(
            api,
            session,
            store.layer,
            output.layer,
            desktop,
            deviceAuth,
            NodeServices.layer,
          ),
        ),
      ),
    ),
  );
  return { recorded, output, store, result };
}

describe("auth login --token", () => {
  it("verifies token, persists profile, auto-selects unambiguous workspace, and never prints token", async () => {
    const { recorded, output, store, result } = run((req) => {
      if (req.url.endsWith("/api/user/me")) {
        return json({
          id: "u_1",
          name: "Ada",
          email: "ada@example.test",
          image: null,
          role: "member",
        });
      }
      if (req.url.endsWith("/api/workspace")) {
        return json([
          {
            id: "ws_only",
            name: "Acme",
            slug: "acme",
            logo: null,
            description: null,
            createdAt: "2026-12-01T00:00:00Z",
            role: "owner",
          },
        ]);
      }
      return json({ message: "not found" }, 404);
    }, SECRET_TOKEN);

    const outcome = await result;
    expect(Result.isSuccess(outcome)).toBe(true);
    expect(recorded.map((r) => new URL(r.url).pathname)).toEqual([
      "/api/user/me",
      "/api/workspace",
    ]);
    expect(recorded[0]?.authorization).toBe(`Bearer ${SECRET_TOKEN}`);

    const stdout = output.stdout.join("");
    expect(stdout).not.toContain(SECRET_TOKEN);
    const parsed = JSON.parse(stdout);
    expect(parsed).toEqual({
      authenticated: true,
      method: "token",
      apiUrl: "https://api.example.test",
      profile: "default",
      user: { id: "u_1", name: "Ada", email: "ada@example.test" },
      workspaceId: "ws_only",
    });

    const saved = store.read().profiles.default;
    expect(saved?.token).toBe(SECRET_TOKEN);
    expect(saved?.workspaceId).toBe("ws_only");
    expect(saved?.user?.email).toBe("ada@example.test");
  });

  it("rejects an invalid token without persisting credentials", async () => {
    const { output, store, result } = run(
      () => json({ message: "Invalid token" }, 401),
      SECRET_TOKEN,
    );

    const outcome = await result;
    expect(Result.isFailure(outcome)).toBe(true);
    if (Result.isFailure(outcome)) {
      expect(outcome.failure._tag).toBe("CredentialsRejected");
    }
    expect(store.read().profiles.default).toBeUndefined();
    expect(output.stdout.join("")).not.toContain(SECRET_TOKEN);
    expect(output.stderr.join("")).not.toContain(SECRET_TOKEN);
  });

  it("prints sanitized human output without leaking the token", async () => {
    const { output, result } = run(
      (req) => {
        if (req.url.endsWith("/api/user/me")) {
          return json({
            id: "u_1",
            name: "Ada",
            email: "ada@example.test",
            image: null,
            role: "member",
          });
        }
        return json([]);
      },
      SECRET_TOKEN,
      "human",
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const stdout = output.stdout.join("");
    expect(stdout).toContain("Authenticated as Ada");
    expect(stdout).not.toContain(SECRET_TOKEN);
  });
});
