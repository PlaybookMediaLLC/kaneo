import { brandText } from "@kaneo/branding";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Result } from "effect";
import { describe, expect, it } from "vite-plus/test";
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
import { runWidgetSnippet } from "./snippet.js";

function run(
  respond: Responder,
  options: Parameters<typeof runWidgetSnippet>[0],
) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput("json");
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
    token: "secret-session-token-do-not-leak",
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
      runWidgetSnippet(options).pipe(
        Effect.provide(
          Layer.mergeAll(api, session, output.layer, NodeServices.layer),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

const defaultResponder: Responder = (req) => {
  const pathname = new URL(req.url).pathname;
  if (pathname === "/api/quills/ws_1/context") {
    return json({
      workspace: { id: "ws_1", name: "Acme", slug: "acme-co" },
      actor: { principalId: "p_1", userId: "u_1", workspaceId: "ws_1" },
    });
  }
  if (pathname === "/api/quills/ws_1/settings/widget") {
    return json({
      enabled: true,
      position: "bottom-left",
    });
  }
  return json({ message: "not found" }, 404);
};

describe("widget snippet", () => {
  it("emits script snippet using placement from widget settings and never requests secrets", async () => {
    const { recorded, output, result } = run(defaultResponder, {
      format: "script",
      placement: Option.none(),
    });

    expect(Result.isSuccess(await result)).toBe(true);
    const urls = recorded.map((r) => new URL(r.url).pathname);
    expect(
      urls.some((u) => u.includes("secret") || u.includes("install")),
    ).toBe(false);

    const stdout = output.stdout.join("");
    expect(stdout).not.toContain("wgt_");
    expect(stdout).not.toContain("qbi_");
    expect(stdout).not.toContain("secret-session-token-do-not-leak");

    const parsed = JSON.parse(stdout);
    expect(parsed.placement).toBe("left");
    expect(parsed.sdkUrl).toBe(
      "https://api.example.test/api/quills-public/acme-co/widget/sdk.js",
    );
    expect(parsed.snippet).toContain(
      '<script src="https://api.example.test/api/quills-public/acme-co/widget/sdk.js" defer></script>',
    );
    expect(parsed.snippet).toContain('Quills("init", { placement: "left" });');
    expect(parsed.snippet).not.toContain("data-placement");
  });

  it("emits react snippet with explicit placement override", async () => {
    const { output, result } = run(defaultResponder, {
      format: "react",
      placement: Option.some("right"),
    });

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.format).toBe("react");
    expect(parsed.placement).toBe("right");
    expect(parsed.snippet).toContain(
      brandText('import { QuillsWidget } from "@quills/widget/react"'),
    );
    expect(parsed.snippet).toContain('workspace="acme-co"');
    expect(parsed.snippet).toContain('instanceUrl="https://api.example.test"');
    expect(parsed.snippet).not.toContain("apiUrl=");
  });

  it("emits npm snippet and falls back to right placement if widget settings are inaccessible", async () => {
    const { output, result } = run(
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (pathname === "/api/quills/ws_1/context") {
          return json({
            workspace: { id: "ws_1", name: "Acme", slug: "acme-co" },
            actor: { principalId: "p_1", userId: "u_1", workspaceId: "ws_1" },
          });
        }
        return json({ message: "forbidden" }, 403);
      },
      {
        format: "npm",
        placement: Option.none(),
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.format).toBe("npm");
    expect(parsed.placement).toBe("right");
    expect(parsed.snippet).toContain(
      brandText('import { Quills } from "@quills/widget"'),
    );
    expect(parsed.snippet).toContain("Quills.init({");
    expect(parsed.snippet).toContain('workspace: "acme-co"');
    expect(parsed.snippet).toContain('instanceUrl: "https://api.example.test"');
    expect(parsed.snippet).not.toContain("apiUrl:");
  });
});
