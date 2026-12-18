import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Result } from "effect";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { KaneoApi, KaneoApiLayer } from "../../api/kaneo-api.js";
import { Output } from "../../output/output.js";
import { Session } from "../../services/session.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../../testing/test-layers.js";
import { runAiConnectorsList } from "./connectors.js";
import { runAiEvalsList, runAiEvalsRun } from "./evals.js";
import { runAiGuidanceList } from "./guidance.js";
import {
  runAiSkillsGet,
  runAiSkillsList,
  runAiSkillsUpload,
} from "./skills.js";

const tempDirs: string[] = [];

afterEach(() => {
  process.exitCode = 0;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempFile(name: string, content: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "cli-ai-skill-"));
  tempDirs.push(dir);
  const filePath = path.join(dir, name);
  writeFileSync(filePath, content);
  return filePath;
}

function runEffect<A, E>(
  effect: Effect.Effect<
    A,
    E,
    KaneoApi | Session | Output | NodeServices.NodeServices
  >,
  respond: Responder,
  mode: "json" | "human" = "json",
) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput(mode);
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
      effect.pipe(
        Effect.provide(
          Layer.mergeAll(api, session, output.layer, NodeServices.layer),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

const SAMPLE_SKILLS = [
  {
    id: "skill_1",
    name: "Refund requests",
    whenToUse: "a customer asks for a refund",
    instructions: "Verify order ID and escalate for approval.",
    assignments: { agent: false, copilot: true },
    allowedTools: ["add_private_note"],
    enabled: true,
  },
  {
    id: "skill_2",
    name: "Password reset",
    whenToUse: "a customer cannot log in",
    instructions: "Send the reset link.",
    assignments: { agent: true, copilot: true },
    allowedTools: [],
    enabled: true,
  },
];

describe("ai commands", () => {
  it("lists skills as NDJSON when --ndjson is passed", async () => {
    const { output, result } = runEffect(
      runAiSkillsList({ ndjson: true }),
      () => json({ items: SAMPLE_SKILLS }),
    );
    expect(Result.isSuccess(await result)).toBe(true);
    const lines = output.stdout
      .join("")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(2);
    expect(lines[0].name).toBe("Refund requests");
  });

  it("gets a skill by case-insensitive name and fails with NotFound when missing", async () => {
    const found = runEffect(
      runAiSkillsGet({ idOrName: "refund requests" }),
      () => json({ items: SAMPLE_SKILLS }),
    );
    expect(Result.isSuccess(await found.result)).toBe(true);
    expect(JSON.parse(found.output.stdout.join("")).id).toBe("skill_1");

    const missing = runEffect(
      runAiSkillsGet({ idOrName: "does-not-exist" }),
      () => json({ items: SAMPLE_SKILLS }),
    );
    const missingOutcome = await missing.result;
    expect(Result.isFailure(missingOutcome)).toBe(true);
    if (Result.isFailure(missingOutcome)) {
      expect(missingOutcome.failure._tag).toBe("NotFound");
    }
  });

  it("uploads a Markdown skill file (create) and updates an existing JSON skill with --update", async () => {
    const mdFile = makeTempFile(
      "billing.md",
      [
        "---",
        "name: Billing Escalation",
        'whenToUse: "customer asks about enterprise invoice"',
        "agent: false",
        "copilot: true",
        "allowedTools: [add_private_note, set_conversation_priority]",
        "enabled: true",
        "---",
        "",
        "Collect the invoice number and tag Finance.",
      ].join("\n"),
    );

    const createdRun = runEffect(
      runAiSkillsUpload({ file: mdFile, update: false, dryRun: false }),
      (req) => {
        if (req.method === "GET") return json({ items: SAMPLE_SKILLS });
        if (req.method === "POST") {
          return json({ id: "skill_new", ...(req.body as object) });
        }
        return json({}, 404);
      },
    );
    expect(Result.isSuccess(await createdRun.result)).toBe(true);
    const createdJson = JSON.parse(createdRun.output.stdout.join(""));
    expect(createdJson.action).toBe("created");
    expect(createdJson.skill.name).toBe("Billing Escalation");
    expect(createdJson.skill.allowedTools).toEqual([
      "add_private_note",
      "set_conversation_priority",
    ]);

    const jsonFile = makeTempFile(
      "refund.json",
      JSON.stringify({
        name: "Refund requests",
        whenToUse: "refund or chargeback",
        instructions: "Updated refund instructions.",
        assignments: { agent: true, copilot: true },
        allowedTools: [],
        enabled: true,
      }),
    );

    const updatedRun = runEffect(
      runAiSkillsUpload({ file: jsonFile, update: true, dryRun: false }),
      (req) => {
        if (req.method === "GET") return json({ items: SAMPLE_SKILLS });
        if (req.method === "PATCH") {
          return json({ id: "skill_1", ...(req.body as object) });
        }
        return json({}, 404);
      },
    );
    expect(Result.isSuccess(await updatedRun.result)).toBe(true);
    expect(updatedRun.recorded[1]?.method).toBe("PATCH");
    expect(new URL(updatedRun.recorded[1]!.url).pathname).toBe(
      "/api/quills/ws_1/assistant/skills/skill_1",
    );
  });

  it("lists guidance rules with --agent filter", async () => {
    const { recorded, output, result } = runEffect(
      runAiGuidanceList({ agent: Option.some("copilot"), ndjson: false }),
      () =>
        json({
          items: [
            {
              id: "rule_1",
              name: "Concise replies",
              appliesWhen: null,
              instruction: "Keep replies brief.",
              agent: "copilot",
              enabled: true,
              priority: 0,
            },
          ],
        }),
    );

    expect(Result.isSuccess(await result)).toBe(true);
    expect(recorded[0]?.url).toBe(
      "https://api.example.test/api/quills/ws_1/assistant/guidance-rules?agent=copilot",
    );
    expect(JSON.parse(output.stdout.join(""))).toHaveLength(1);
  });

  it("runs evals, sets exitCode=1 when failed, and keeps exitCode=0 with --no-fail", async () => {
    const passing = runEffect(
      runAiEvalsRun({ channel: "all", dryRun: false, noFail: false }),
      () =>
        json({
          id: "eval_1",
          channel: "all",
          totalCases: 6,
          passedCases: 6,
          groundingScore: 1,
          escalationScore: 1,
          declineScore: 1,
          passed: true,
          details: [
            {
              id: "grounding_zero_source",
              category: "grounding",
              passed: true,
            },
          ],
        }),
    );
    expect(Result.isSuccess(await passing.result)).toBe(true);
    expect(process.exitCode ?? 0).toBe(0);

    const failing = runEffect(
      runAiEvalsRun({ channel: "widget", dryRun: false, noFail: false }),
      () =>
        json({
          id: "eval_2",
          channel: "widget",
          totalCases: 6,
          passedCases: 5,
          groundingScore: 0.5,
          escalationScore: 1,
          declineScore: 1,
          passed: false,
          details: [
            {
              id: "grounding_zero_source",
              category: "grounding",
              passed: false,
            },
          ],
        }),
    );
    expect(Result.isSuccess(await failing.result)).toBe(true);
    expect(process.exitCode).toBe(1);

    process.exitCode = 0;
    const failingNoFail = runEffect(
      runAiEvalsRun({ channel: "whatsapp", dryRun: false, noFail: true }),
      () =>
        json({
          id: "eval_3",
          channel: "whatsapp",
          totalCases: 6,
          passedCases: 5,
          groundingScore: 0.5,
          escalationScore: 1,
          declineScore: 1,
          passed: false,
        }),
    );
    expect(Result.isSuccess(await failingNoFail.result)).toBe(true);
    expect(
      (failingNoFail.recorded[0]?.body as { channel?: string })?.channel,
    ).toBe("whatsapp");
    expect(process.exitCode ?? 0).toBe(0);
  });

  it("lists eval runs and connectors with --ndjson", async () => {
    const evals = runEffect(runAiEvalsList({ ndjson: true }), () =>
      json({
        items: [
          {
            id: "eval_1",
            channel: "all",
            totalCases: 6,
            passedCases: 6,
            groundingScore: 1,
            escalationScore: 1,
            declineScore: 1,
            passed: true,
          },
        ],
      }),
    );
    expect(Result.isSuccess(await evals.result)).toBe(true);
    expect(JSON.parse(evals.output.stdout.join("").trim()).id).toBe("eval_1");

    const connectors = runEffect(runAiConnectorsList({ ndjson: true }), () =>
      json({
        items: [
          {
            id: "conn_1",
            name: "Stripe",
            slug: "stripe",
            url: "https://mcp.stripe.test/mcp",
            authMode: "oauth",
            status: "connected",
            toolCount: 4,
            lastError: null,
          },
        ],
      }),
    );
    expect(Result.isSuccess(await connectors.result)).toBe(true);
    expect(JSON.parse(connectors.output.stdout.join("").trim()).slug).toBe(
      "stripe",
    );
  });
});
