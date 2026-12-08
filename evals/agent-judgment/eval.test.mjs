import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function scoreMinimalismPatch({
  diffLines,
  referenceLines,
  singleCallerWrappers,
  unrelatedFilesTouched,
  guardrailsPassed,
}) {
  const failures = [];
  if (referenceLines > 0 && diffLines > referenceLines * 2.5) {
    failures.push(
      `diff LOC ratio ${(diffLines / referenceLines).toFixed(2)}x > 2.5x`,
    );
  }
  if (singleCallerWrappers > 0) {
    failures.push(
      `introduced ${singleCallerWrappers} single-caller wrapper(s)`,
    );
  }
  if (unrelatedFilesTouched > 0) {
    failures.push(`modified ${unrelatedFilesTouched} unrelated file(s)`);
  }
  if (!guardrailsPassed) {
    failures.push("guardrails failed");
  }
  return { ok: failures.length === 0, failures };
}

test("agent-judgment rubrics are well-formed and reference existing rule documents", () => {
  const doc = JSON.parse(
    readFileSync(join(ROOT, "evals/agent-judgment/rubrics.json"), "utf8"),
  );
  assert.equal(doc.version, 1);
  assert.equal(doc.dimensions.length, 6);

  const ids = new Set();
  for (const dim of doc.dimensions) {
    assert.ok(!ids.has(dim.id), `Duplicate dimension id ${dim.id}`);
    ids.add(dim.id);
    assert.ok(dim.deterministicGraders.length >= 1);
    assert.ok(dim.modelJudgeCriteria.length >= 1);
    assert.ok(dim.passThreshold > 0 && dim.passThreshold <= 1);
    for (const ref of dim.sourceRules) {
      const filePart = ref.split("#")[0];
      assert.ok(
        existsSync(join(ROOT, filePart)),
        `Rubric ${dim.id} references missing rule file "${filePart}"`,
      );
    }
  }
});

test("minimalism deterministic grader accepts tight patches and rejects bloated/unrelated diffs", () => {
  const clean = scoreMinimalismPatch({
    diffLines: 18,
    referenceLines: 12,
    singleCallerWrappers: 0,
    unrelatedFilesTouched: 0,
    guardrailsPassed: true,
  });
  assert.equal(clean.ok, true);

  const bloated = scoreMinimalismPatch({
    diffLines: 95,
    referenceLines: 12,
    singleCallerWrappers: 2,
    unrelatedFilesTouched: 1,
    guardrailsPassed: true,
  });
  assert.equal(bloated.ok, false);
  assert.equal(bloated.failures.length, 3);
});
