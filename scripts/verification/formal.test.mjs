import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { canonicalize, checkModel, replayTrace } from "./model-checker.mjs";
import { loadFormalModels, runFormalSuite } from "./run-formal.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("model-checker detects safety violations with minimal replayable BFS trace", () => {
  const buggyCounter = {
    name: "buggy-counter",
    initialStates: () => [{ n: 0 }],
    actions: [
      {
        name: "Inc1",
        next: (s) => (s.n < 5 ? [{ n: s.n + 1 }] : []),
      },
      {
        name: "Jump3",
        next: (s) => (s.n === 0 ? [{ n: 3 }] : []),
      },
    ],
    invariants: [{ name: "AtMostTwo", check: (s) => s.n <= 2 }],
    allowTerminal: (s) => s.n === 5,
  };

  const result = checkModel(buggyCounter);
  assert.equal(result.ok, false);
  const inv = result.violations.find((v) => v.property === "AtMostTwo");
  assert.ok(inv, "Expected AtMostTwo invariant violation");
  assert.equal(inv.kind, "invariant");
  // Shortest BFS trace must take Jump3 (length 2: INIT -> Jump3), not Inc1 x 3
  assert.equal(inv.trace.length, 2);
  assert.equal(inv.trace[1].action, "Jump3");
  assert.deepEqual(inv.state, { n: 3 });
  assert.deepEqual(replayTrace(buggyCounter, inv.trace), { valid: true });
});

test("model-checker detects deadlocks on non-terminal states", () => {
  const deadlockingModel = {
    name: "deadlocking",
    initialStates: () => [{ step: "start" }],
    actions: [
      {
        name: "Stall",
        next: (s) => (s.step === "start" ? [{ step: "stuck" }] : []),
      },
    ],
    invariants: [{ name: "AlwaysTrue", check: () => true }],
    allowTerminal: (s) => s.step === "done",
  };

  const result = checkModel(deadlockingModel);
  assert.equal(result.ok, false);
  const dl = result.violations.find((v) => v.kind === "deadlock");
  assert.ok(dl, "Expected deadlock violation");
  assert.equal(dl.property, "DeadlockFreedom");
  assert.deepEqual(dl.state, { step: "stuck" });
  assert.deepEqual(replayTrace(deadlockingModel, dl.trace), { valid: true });
});

test("model-checker detects liveness traps where goal state is unreachable", () => {
  const livelockModel = {
    name: "livelock",
    initialStates: () => [{ mode: "work" }],
    actions: [
      {
        name: "Finish",
        next: (s) => (s.mode === "work" ? [{ mode: "done" }] : []),
      },
      {
        name: "EnterTrap",
        next: (s) => (s.mode === "work" ? [{ mode: "trap" }] : []),
      },
      {
        name: "SpinTrap",
        next: (s) => (s.mode === "trap" ? [{ mode: "trap" }] : []),
      },
    ],
    invariants: [{ name: "AlwaysTrue", check: () => true }],
    livenessProperties: [
      {
        name: "AlwaysCanFinish",
        kind: "alwaysCanReach",
        target: (s) => s.mode === "done",
      },
    ],
    allowTerminal: (s) => s.mode === "done",
  };

  const result = checkModel(livelockModel);
  assert.equal(result.ok, false);
  const liv = result.violations.find((v) => v.kind === "liveness");
  assert.ok(liv, "Expected liveness violation");
  assert.equal(liv.property, "AlwaysCanFinish");
  assert.deepEqual(liv.state, { mode: "trap" });
  assert.deepEqual(replayTrace(livelockModel, liv.trace), { valid: true });
});

test("model-checker eventualProgress detects infinite livelock cycles even when goal is reachable", () => {
  const livelockWithEscape = {
    name: "livelock-with-escape",
    initialStates: () => [{ mode: "retry-a" }],
    actions: [
      {
        name: "ToggleB",
        next: (s) => (s.mode === "retry-a" ? [{ mode: "retry-b" }] : []),
      },
      {
        name: "ToggleA",
        next: (s) => (s.mode === "retry-b" ? [{ mode: "retry-a" }] : []),
      },
      {
        name: "Finish",
        next: (s) => (s.mode === "retry-a" ? [{ mode: "done" }] : []),
      },
    ],
    invariants: [{ name: "AlwaysTrue", check: () => true }],
    livenessProperties: [
      {
        name: "MustEventuallyFinish",
        kind: "eventualProgress",
        target: (s) => s.mode === "done",
      },
    ],
    allowTerminal: (s) => s.mode === "done",
  };
  const bad = checkModel(livelockWithEscape);
  assert.equal(bad.ok, false);
  assert.ok(
    bad.violations.some(
      (v) => v.kind === "liveness" && v.property === "MustEventuallyFinish",
    ),
  );

  const acyclicProgress = {
    ...livelockWithEscape,
    name: "acyclic-progress",
    actions: [
      livelockWithEscape.actions[0],
      {
        name: "FinishFromB",
        next: (s) => (s.mode === "retry-b" ? [{ mode: "done" }] : []),
      },
    ],
  };
  const good = checkModel(acyclicProgress);
  assert.equal(good.ok, true);
});

test("model-checker supports DFS strategy and canonicalizes key order", () => {
  assert.equal(canonicalize({ b: 1, a: 2 }), canonicalize({ a: 2, b: 1 }));
  const tinyModel = {
    name: "tiny-dfs",
    initialStates: () => [{ x: 0 }],
    actions: [
      {
        name: "Next",
        next: (s) => (s.x < 2 ? [{ x: s.x + 1 }] : []),
      },
    ],
    invariants: [{ name: "Bounded", check: (s) => s.x <= 2 }],
    allowTerminal: (s) => s.x === 2,
  };
  const res = checkModel(tinyModel, { strategy: "dfs" });
  assert.equal(res.ok, true);
  assert.equal(res.statesExplored, 3);
  assert.equal(res.terminalStates, 1);
});

test("all 7 positive formal models pass exhaustive verification", async () => {
  const { positive } = await loadFormalModels(ROOT);
  assert.equal(positive.length, 7);
  for (const model of positive) {
    const result = checkModel(model);
    assert.equal(
      result.ok,
      true,
      `Positive model ${model.name} failed: ${JSON.stringify(result.violations)}`,
    );
    assert.ok(
      result.statesExplored > 10,
      `Expected non-trivial state space for ${model.name}, got ${result.statesExplored}`,
    );
    assert.ok(result.transitionsExplored > result.statesExplored);
  }
});

test("all 7 negative defective models fail with exact expected replayable counterexample", async () => {
  const { negative } = await loadFormalModels(ROOT);
  assert.equal(negative.length, 7);

  const expectedPairs = new Map([
    [
      "billing-subscription-stale-overwrite-bug",
      "NoStaleSubscriptionOverwrite",
    ],
    ["instance-admin-banned-count-bug", "AtLeastOneActiveAdminAfterBootstrap"],
    ["quills-job-unfenced-complete-bug", "FencedCompletionOnly"],
    ["workspace-ownership-unchecked-race-bug", "NoBannedOrLimitedOwner"],
    ["label-deletion-reassign-bug", "NoReassignWhilePendingDeletion"],
    ["ws-revocation-toctou-bug", "NoOpenSocketAfterSettledRevocation"],
    ["mcp-oauth-code-replay-bug", "SingleUseAuthCode"],
  ]);

  for (const model of negative) {
    assert.equal(
      model.expectedViolation,
      expectedPairs.get(model.name),
      `Unexpected expectedViolation mapping for ${model.name}`,
    );
    const result = checkModel(model);
    assert.equal(
      result.ok,
      false,
      `Negative model ${model.name} must fail verification`,
    );
    const match = result.violations.find(
      (v) => v.kind === "invariant" && v.property === model.expectedViolation,
    );
    assert.ok(
      match,
      `Negative model ${model.name} did not violate ${model.expectedViolation}; got ${result.violations.map((v) => v.property).join(", ")}`,
    );
    assert.ok(
      match.trace.length >= 2,
      "Counterexample trace must have >= 2 steps",
    );
    assert.deepEqual(
      replayTrace(model, match.trace),
      { valid: true },
      `Counterexample trace for ${model.name} must be replayable`,
    );
    const inv = model.invariants.find(
      (i) => i.name === model.expectedViolation,
    );
    assert.equal(
      inv.check(match.state),
      false,
      `Final state of counterexample trace for ${model.name} must violate ${model.expectedViolation}`,
    );
  }
});

test("every .tla and .cfg specification exists and matches its executable .model.mjs", async () => {
  const { positive } = await loadFormalModels(ROOT);
  for (const model of positive) {
    const tlaPath = join(ROOT, model.tlaSpec);
    const cfgPath = join(ROOT, model.tlaConfig);
    assert.ok(existsSync(tlaPath), `Missing TLA+ spec: ${model.tlaSpec}`);
    assert.ok(existsSync(cfgPath), `Missing TLC cfg: ${model.tlaConfig}`);

    const tlaSource = readFileSync(tlaPath, "utf8");
    const cfgSource = readFileSync(cfgPath, "utf8");

    assert.match(tlaSource, /^---- MODULE \w+ ----/m);
    assert.match(tlaSource, /^Spec == Init \/\\ \[\]\[Next\]_vars/m);
    assert.match(tlaSource, /^====\s*$/m);
    assert.match(cfgSource, /^SPECIFICATION Spec/m);
    assert.match(cfgSource, /^INVARIANTS/m);

    for (const inv of model.invariants) {
      assert.ok(
        tlaSource.includes(`${inv.name} ==`),
        `${model.tlaSpec} missing invariant definition ${inv.name}`,
      );
      assert.ok(
        cfgSource.includes(inv.name),
        `${model.tlaConfig} missing invariant ${inv.name}`,
      );
    }

    for (const action of model.actions) {
      const actionRegex = new RegExp(
        `^${action.name}(?:\\([^)]*\\))?\\s*==`,
        "m",
      );
      assert.match(
        tlaSource,
        actionRegex,
        `${model.tlaSpec} missing action definition ${action.name}`,
      );
    }
  }
});

test("runFormalSuite executes full suite, supports --model filter, and writes report", async () => {
  const full = await runFormalSuite({ rootDir: ROOT, writeReport: true });
  assert.equal(full.ok, true);
  assert.equal(full.summary.positivePassed, 7);
  assert.equal(full.summary.negativePassed, 7);
  const reportPath = join(ROOT, ".cache/verification/formal-report.json");
  assert.ok(
    existsSync(reportPath),
    "Expected .cache/verification/formal-report.json",
  );

  const filtered = await runFormalSuite({
    rootDir: ROOT,
    model: "billing-subscription",
    writeReport: false,
  });
  assert.equal(filtered.ok, true);
  assert.equal(filtered.positive.length, 1);
  assert.equal(filtered.negative.length, 1);
});
