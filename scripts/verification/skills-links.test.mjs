import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const ALIEN_REPO_MARKERS = [
  /oppulence\s+canvas/i,
  /\bcorinthian\/\./i,
  /\.claude\/agents\/senior-code-critic\.md/i,
  /\.claude\/agents\/nextjs-deep-bug-hunter\.md/i,
  /\.claude\/agents\/premium-ui-architect\.md/i,
];

function collectSkillFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) collectSkillFiles(full, out);
    else if (name === "SKILL.md") out.push(full);
  }
  return out;
}

function extractBacktickedRepoPaths(markdown) {
  const paths = new Set();
  const re =
    /`((?:\.agents|\.claude|\.github|apps|packages|scripts|verification|docs|tests|charts)\/[A-Za-z0-9_./-]+\.(?:md|mjs|ts|tsx|json|yml|yaml|sh|tla|cfg))`/g;
  for (const match of markdown.matchAll(re)) {
    const candidate = match[1];
    if (candidate.includes("*") || candidate.includes("<")) continue;
    paths.add(candidate);
  }
  return [...paths];
}

test("agent skills contain no alien-repo contamination and only reference existing repo paths", () => {
  const files = [
    ...collectSkillFiles(join(ROOT, ".agents/skills")),
    ...collectSkillFiles(join(ROOT, "skills")),
  ];
  assert.ok(files.length > 0, "Expected at least one SKILL.md file");

  const broken = [];
  const contaminated = [];

  for (const absPath of files) {
    const rel = absPath.slice(ROOT.length + 1);
    const text = readFileSync(absPath, "utf8");
    for (const marker of ALIEN_REPO_MARKERS) {
      if (marker.test(text)) {
        contaminated.push(`${rel} matches alien-repo marker ${marker}`);
      }
    }
    for (const refPath of extractBacktickedRepoPaths(text)) {
      if (!existsSync(join(ROOT, refPath))) {
        broken.push(`${rel} references nonexistent path "${refPath}"`);
      }
    }
  }

  assert.deepEqual(contaminated, []);
  assert.deepEqual(broken, []);
});

test("directory AGENTS.md files exist and preserve required contract sections", () => {
  const apiAgents = readFileSync(join(ROOT, "apps/api/AGENTS.md"), "utf8");
  assert.ok(apiAgents.includes("## Hard rejection rules"));
  assert.ok(apiAgents.includes("## Required request and query path"));
  assert.ok(apiAgents.includes("## Evidence required before completion"));

  const mobileAgents = readFileSync(
    join(ROOT, "apps/mobile/AGENTS.md"),
    "utf8",
  );
  assert.ok(mobileAgents.includes("## Rules"));
});
