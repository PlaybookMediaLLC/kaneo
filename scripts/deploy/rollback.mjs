#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const DEFAULT_IMAGE_REPO = "ghcr.io/playbookmediallc/kaneo";
export const DIGEST_PATTERN = /^sha256:[a-f0-9]{64}$/;
export const GIT_SHA_PATTERN = /^[a-f0-9]{40}$/;
export const APP_NAME_PATTERN = /^[a-z][a-z0-9-]{0,30}[a-z0-9]$/;
const OIDC_ISSUER = "https://token.actions.githubusercontent.com";
const DEFAULT_IDENTITY_REGEXP = "^https://github\\.com/PlaybookMediaLLC/kaneo/";

export function validateImageDigest(raw) {
  const value = String(raw ?? "").trim();
  assert.match(
    value,
    DIGEST_PATTERN,
    "Image digest must match ^sha256:[a-f0-9]{64}$",
  );
  return value;
}

export function parseTargetRef(raw, repo = DEFAULT_IMAGE_REPO) {
  const value = String(raw ?? "").trim();
  if (DIGEST_PATTERN.test(value)) {
    return {
      kind: "digest",
      input: value,
      digest: value,
      imageRef: `${repo}@${value}`,
    };
  }
  if (GIT_SHA_PATTERN.test(value)) {
    const tag = `deploy-${value}`;
    return {
      kind: "git-sha",
      input: value,
      sha: value,
      tag,
      imageRef: `${repo}:${tag}`,
    };
  }
  throw new Error(
    "target_ref must be a 40-char lowercase git SHA or immutable sha256:<64-hex> digest",
  );
}

export function extractDigestFromInspect(output) {
  const text = String(output ?? "");
  const labeled = text.match(/^\s*Digest:\s*(sha256:[a-f0-9]{64})\s*$/im);
  if (labeled) return validateImageDigest(labeled[1]);
  const bare = text.match(/\b(sha256:[a-f0-9]{64})\b/);
  if (bare) return validateImageDigest(bare[1]);
  throw new Error("Could not extract immutable sha256 digest from manifest");
}

export function extractCurrentDeploymentInfo(apps, appName) {
  const list = Array.isArray(apps) ? apps : [];
  const matches = list.filter((app) => app?.spec?.name === appName);
  assert.ok(
    matches.length <= 1,
    `Multiple DigitalOcean apps matched DO_APP_NAME=${appName}`,
  );
  const app = matches[0];
  if (!app?.active_deployment) return null;
  const active = app.active_deployment;
  const rawDigest = active.spec?.services?.[0]?.image?.digest ?? "";
  if (!DIGEST_PATTERN.test(rawDigest)) return null;
  const primaryDomain = active.spec?.domains?.find(
    (domain) => domain.type === "PRIMARY",
  )?.domain;
  const url = primaryDomain ? `https://${primaryDomain}` : (app.live_url ?? "");
  return {
    appId: app.id ?? "",
    deploymentId: active.id ?? "",
    digest: rawDigest,
    url,
  };
}

export function shouldAutoRollback({ previousDigest, deployedDigest }) {
  if (!DIGEST_PATTERN.test(String(previousDigest ?? ""))) return false;
  if (!DIGEST_PATTERN.test(String(deployedDigest ?? ""))) return false;
  return previousDigest !== deployedDigest;
}

export function classifyCosignVerifyResult({
  status,
  stdout = "",
  stderr = "",
}) {
  if (status === 0) {
    return { status: "verified", detail: "Cosign signature verified." };
  }
  const combined = `${stdout}\n${stderr}`;
  const hasTamperOrMismatch =
    /no matching signatures|invalid signature|certificate.*mismatch|verification failed/i.test(
      combined,
    );
  const hasNoSignatures =
    /\bno signatures found\b|NAME_UNKNOWN|MANIFEST_UNKNOWN/i.test(combined);
  if (hasNoSignatures && !hasTamperOrMismatch) {
    return {
      status: "unsigned",
      detail: "No Cosign signature attached to this image digest.",
    };
  }
  return {
    status: "invalid",
    detail: "Cosign signature verification failed.",
  };
}

export function buildDiscordAlertPayload({
  title,
  environment = "production",
  reason = "",
  previousDigest = "",
  targetDigest = "",
  runUrl = "",
  canaryFailures = [],
}) {
  const lines = [`**${title}** (${environment})`];
  if (reason) lines.push(`Reason: ${reason}`);
  if (targetDigest) lines.push(`Target digest: \`${targetDigest}\``);
  if (previousDigest) lines.push(`Previous digest: \`${previousDigest}\``);
  if (canaryFailures.length > 0) {
    lines.push(`Canary failures: ${canaryFailures.join("; ")}`);
  }
  if (runUrl) lines.push(`Workflow run: ${runUrl}`);
  return {
    content: lines.join("\n").slice(0, 1950),
    allowed_mentions: { parse: [] },
  };
}

function writeGithubOutputs(entries) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  for (const [key, rawValue] of Object.entries(entries)) {
    const value = String(rawValue ?? "").replace(/[\r\n]+/g, " ");
    appendFileSync(outputPath, `${key}=${value}\n`);
  }
}

function runCommand(binary, args) {
  try {
    return execFileSync(binary, args, {
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
      timeout: 60_000,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch {
    throw new Error(`${binary} ${args.slice(0, 3).join(" ")} failed`);
  }
}

function cmdCapturePrevious(emitGithubOutput) {
  const appName = process.env.DO_APP_NAME || "kaneo-production";
  assert.match(appName, APP_NAME_PATTERN, "Invalid DO_APP_NAME");
  const apps = JSON.parse(
    runCommand("doctl", ["apps", "list", "--output", "json"]),
  );
  const info = extractCurrentDeploymentInfo(apps, appName) ?? {
    appId: "",
    deploymentId: "",
    digest: "",
    url: "",
  };
  if (emitGithubOutput) {
    writeGithubOutputs({
      app_id: info.appId,
      deployment_id: info.deploymentId,
      digest: info.digest,
      url: info.url,
    });
  }
  console.log(JSON.stringify(info, null, 2));
}

function inspectImageDigest(imageRef) {
  const out = runCommand("docker", [
    "buildx",
    "imagetools",
    "inspect",
    imageRef,
  ]);
  return extractDigestFromInspect(out);
}

function cmdVerifyDigest(rawDigest, emitGithubOutput) {
  const repo = process.env.KANEO_IMAGE_REPO || DEFAULT_IMAGE_REPO;
  const digest = validateImageDigest(rawDigest);
  const image = `${repo}@${digest}`;
  const inspected = inspectImageDigest(image);
  assert.equal(
    inspected,
    digest,
    "Inspected GHCR manifest digest did not match requested digest",
  );
  const result = { digest, image };
  if (emitGithubOutput) {
    writeGithubOutputs(result);
  }
  console.log(JSON.stringify(result, null, 2));
}

function cmdResolveRef(rawRef, emitGithubOutput) {
  const repo = process.env.KANEO_IMAGE_REPO || DEFAULT_IMAGE_REPO;
  const parsed = parseTargetRef(rawRef, repo);
  const digest = inspectImageDigest(parsed.imageRef);
  if (parsed.kind === "digest") {
    assert.equal(digest, parsed.digest, "Inspected manifest digest mismatch");
  }
  const result = {
    kind: parsed.kind,
    input: parsed.input,
    imageRepo: repo,
    digest,
    image: `${repo}@${digest}`,
  };
  if (emitGithubOutput) {
    writeGithubOutputs({
      kind: result.kind,
      digest: result.digest,
      image: result.image,
    });
  }
  console.log(JSON.stringify(result, null, 2));
}

function cmdVerifySignature(imageRef, emitGithubOutput) {
  const match =
    /^ghcr\.io\/[a-z0-9-]+\/[a-z0-9_./-]+@(sha256:[a-f0-9]{64})$/.exec(
      String(imageRef ?? "").trim(),
    );
  assert.ok(match, "verify-signature requires an immutable GHCR digest ref");
  const identityRegexp =
    process.env.COSIGN_IDENTITY_REGEXP || DEFAULT_IDENTITY_REGEXP;
  const proc = spawnSync(
    "cosign",
    [
      "verify",
      `--certificate-oidc-issuer=${OIDC_ISSUER}`,
      `--certificate-identity-regexp=${identityRegexp}`,
      match[0],
    ],
    { encoding: "utf8", timeout: 60_000 },
  );
  const verdict = classifyCosignVerifyResult({
    status: proc.status ?? 1,
    stdout: proc.stdout ?? "",
    stderr: proc.stderr ?? "",
  });
  if (emitGithubOutput) {
    writeGithubOutputs({ cosign_status: verdict.status });
  }
  console.log(JSON.stringify(verdict, null, 2));
  if (verdict.status === "unsigned") {
    console.error(
      `::notice::No Cosign signature found for ${match[0]}; continuing for legacy unsigned digest.`,
    );
    return;
  }
  if (verdict.status !== "verified") {
    throw new Error(verdict.detail);
  }
}

function readCanaryFailures(reportPath) {
  if (!reportPath || !existsSync(reportPath)) return [];
  try {
    const parsed = JSON.parse(readFileSync(reportPath, "utf8"));
    return Array.isArray(parsed?.failures) ? parsed.failures.map(String) : [];
  } catch {
    return [];
  }
}

async function cmdAlert() {
  const webhook = (process.env.CANARY_WEBHOOK || "").trim();
  if (!webhook) {
    console.log("CANARY_WEBHOOK is not configured; skipping Discord alert.");
    return;
  }
  const payload = buildDiscordAlertPayload({
    title: process.env.ALERT_TITLE || "DigitalOcean deployment alert",
    environment: process.env.DEPLOY_ENVIRONMENT || "production",
    reason: process.env.ROLLBACK_REASON || "",
    previousDigest: process.env.PREVIOUS_DIGEST || "",
    targetDigest: process.env.TARGET_DIGEST || "",
    runUrl: process.env.RUN_URL || "",
    canaryFailures: readCanaryFailures(process.env.CANARY_REPORT_PATH || ""),
  });
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.log(`::warning::Discord webhook returned HTTP ${res.status}.`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`::warning::Discord webhook delivery failed: ${message}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const emitGithubOutput = args.includes("--github-output");
  const positional = args.filter((arg) => arg !== "--github-output");
  const [command, value] = positional;

  if (command === "capture-previous") {
    cmdCapturePrevious(emitGithubOutput);
    return;
  }
  if (command === "verify-digest") {
    cmdVerifyDigest(value, emitGithubOutput);
    return;
  }
  if (command === "resolve-ref") {
    cmdResolveRef(value, emitGithubOutput);
    return;
  }
  if (command === "verify-signature") {
    cmdVerifySignature(value, emitGithubOutput);
    return;
  }
  if (command === "alert") {
    await cmdAlert();
    return;
  }
  throw new Error(
    "Usage: node scripts/deploy/rollback.mjs capture-previous|verify-digest|resolve-ref|verify-signature|alert",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
