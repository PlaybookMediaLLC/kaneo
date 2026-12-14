import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Result } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { KaneoApiLayer } from "../api/kaneo-api.js";
import { CliEnvironmentLive } from "../services/cli-environment.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../testing/test-layers.js";
import { runApi } from "./api.js";

function run(respond: Responder, options: Parameters<typeof runApi>[0]) {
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
      runApi(options).pipe(
        Effect.provide(
          Layer.mergeAll(
            api,
            session,
            output.layer,
            CliEnvironmentLive,
            NodeServices.layer,
          ),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

describe("api command", () => {
  it("supports single-argument GET shorthand (api /quills/ws_1/context)", async () => {
    const { recorded, output, result } = run(() => json({ ok: true }), {
      method: "/quills/ws_1/context",
      path: Option.none(),
      fields: [],
      input: Option.none(),
      query: [],
    });

    expect(Result.isSuccess(await result)).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.url).toBe(
      "https://api.example.test/api/quills/ws_1/context",
    );
    expect(JSON.parse(output.stdout.join(""))).toEqual({ ok: true });
  });

  it("keeps existing method + path invocation working", async () => {
    const { recorded, output, result } = run(() => json({ created: true }), {
      method: "POST",
      path: Option.some("/quills/ws_1/assistant/eval-runs"),
      fields: ["channel=all"],
      input: Option.none(),
      query: [],
    });

    expect(Result.isSuccess(await result)).toBe(true);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.url).toBe(
      "https://api.example.test/api/quills/ws_1/assistant/eval-runs",
    );
    expect(recorded[0]?.body).toEqual({ channel: "all" });
    expect(JSON.parse(output.stdout.join(""))).toEqual({ created: true });
  });

  it("rejects HTTP method without a path", async () => {
    const { result } = run(() => json({}), {
      method: "POST",
      path: Option.none(),
      fields: [],
      input: Option.none(),
      query: [],
    });

    const outcome = await result;
    expect(Result.isFailure(outcome)).toBe(true);
    if (Result.isFailure(outcome)) {
      expect(outcome.failure._tag).toBe("InvalidArgument");
    }
  });
});
