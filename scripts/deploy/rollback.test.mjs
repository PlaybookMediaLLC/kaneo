import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
import {
  buildDiscordAlertPayload,
  classifyCosignVerifyResult,
  DEFAULT_IMAGE_REPO,
  extractCurrentDeploymentInfo,
  extractDigestFromInspect,
  parseTargetRef,
  shouldAutoRollback,
  validateImageDigest,
} from "./rollback.mjs";

const DIGEST_A = `sha256:${"a".repeat(64)}`;
const DIGEST_B = `sha256:${"b".repeat(64)}`;
const GIT_SHA = "0123456789abcdef0123456789abcdef01234567";

test("validateImageDigest accepts valid sha256 digests and rejects malformed inputs", () => {
  assert.equal(validateImageDigest(`  ${DIGEST_A}  `), DIGEST_A);
  for (const bad of [
    "",
    "sha256:abc",
    `sha256:${"A".repeat(64)}`,
    `sha256:${"a".repeat(63)}g`,
    `${DIGEST_A}; rm -rf /`,
    "latest",
  ]) {
    assert.throws(() => validateImageDigest(bad), undefined, bad);
  }
});

test("parseTargetRef resolves 40-char git SHAs to deploy-<sha> and keeps immutable digests", () => {
  assert.deepEqual(parseTargetRef(DIGEST_A), {
    kind: "digest",
    input: DIGEST_A,
    digest: DIGEST_A,
    imageRef: `${DEFAULT_IMAGE_REPO}@${DIGEST_A}`,
  });
  assert.deepEqual(parseTargetRef(GIT_SHA), {
    kind: "git-sha",
    input: GIT_SHA,
    sha: GIT_SHA,
    tag: `deploy-${GIT_SHA}`,
    imageRef: `${DEFAULT_IMAGE_REPO}:deploy-${GIT_SHA}`,
  });
  for (const bad of [
    "",
    "main",
    "deploy-1234",
    "0123456789abcdef",
    `${GIT_SHA}\nEXTRA=1`,
    "$(whoami)",
  ]) {
    assert.throws(() => parseTargetRef(bad), undefined, bad);
  }
});

test("extractDigestFromInspect parses labeled and raw manifest digests", () => {
  const output = [
    `Name:      ${DEFAULT_IMAGE_REPO}:deploy-${GIT_SHA}`,
    "MediaType: application/vnd.oci.image.index.v1+json",
    `Digest:    ${DIGEST_A}`,
  ].join("\n");
  assert.equal(extractDigestFromInspect(output), DIGEST_A);
  assert.equal(extractDigestFromInspect(DIGEST_B), DIGEST_B);
  assert.throws(() => extractDigestFromInspect("no digest here"));
});

test("extractCurrentDeploymentInfo extracts active digest and primary domain safely", () => {
  const apps = [
    {
      id: "app-prod",
      live_url: "https://kaneo-prod.ondigitalocean.app",
      spec: { name: "kaneo-production" },
      active_deployment: {
        id: "dep-123",
        spec: {
          domains: [{ domain: "app.usealbus.app", type: "PRIMARY" }],
          services: [{ name: "kaneo", image: { digest: DIGEST_A } }],
        },
      },
    },
    {
      id: "app-staging",
      live_url: "https://kaneo-staging.ondigitalocean.app",
      spec: { name: "kaneo-staging" },
      active_deployment: {
        id: "dep-456",
        spec: {
          services: [{ name: "kaneo", image: { digest: DIGEST_B } }],
        },
      },
    },
  ];

  assert.deepEqual(extractCurrentDeploymentInfo(apps, "kaneo-production"), {
    appId: "app-prod",
    deploymentId: "dep-123",
    digest: DIGEST_A,
    url: "https://app.usealbus.app",
  });
  assert.deepEqual(extractCurrentDeploymentInfo(apps, "kaneo-staging"), {
    appId: "app-staging",
    deploymentId: "dep-456",
    digest: DIGEST_B,
    url: "https://kaneo-staging.ondigitalocean.app",
  });
  assert.equal(extractCurrentDeploymentInfo(apps, "nonexistent"), null);
  assert.throws(() =>
    extractCurrentDeploymentInfo([apps[0], apps[0]], "kaneo-production"),
  );
});

test("shouldAutoRollback only triggers when previous and deployed digests are both valid and distinct", () => {
  assert.equal(
    shouldAutoRollback({ previousDigest: DIGEST_A, deployedDigest: DIGEST_B }),
    true,
  );
  assert.equal(
    shouldAutoRollback({ previousDigest: DIGEST_A, deployedDigest: DIGEST_A }),
    false,
  );
  assert.equal(
    shouldAutoRollback({ previousDigest: "", deployedDigest: DIGEST_B }),
    false,
  );
});

test("classifyCosignVerifyResult distinguishes verified, legacy unsigned, and tampered/mismatched signatures", () => {
  assert.equal(
    classifyCosignVerifyResult({ status: 0, stdout: "Verified OK" }).status,
    "verified",
  );
  assert.equal(
    classifyCosignVerifyResult({
      status: 1,
      stderr: "Error: no signatures found for image",
    }).status,
    "unsigned",
  );
  assert.equal(
    classifyCosignVerifyResult({
      status: 1,
      stderr: "Error: no matching signatures: certificate identity mismatch",
    }).status,
    "invalid",
  );
  assert.equal(
    classifyCosignVerifyResult({
      status: 1,
      stderr: "Error: invalid signature",
    }).status,
    "invalid",
  );
});

test("buildDiscordAlertPayload disables mentions and includes audit fields", () => {
  const payload = buildDiscordAlertPayload({
    title: "Automatic rollback executed",
    environment: "production",
    reason: "@everyone canary failed",
    previousDigest: DIGEST_A,
    targetDigest: DIGEST_B,
    runUrl: "https://github.com/PlaybookMediaLLC/kaneo/actions/runs/1",
    canaryFailures: ["Health (/api/health): HTTP 503"],
  });
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.match(payload.content, /Automatic rollback executed/);
  assert.match(payload.content, /HTTP 503/);
  assert.match(payload.content, new RegExp(DIGEST_A));
});

test("CLI capture-previous, resolve-ref, verify-digest, verify-signature and alert work end-to-end with mocked binaries", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "kaneo-rollback-test-"));
  const receivedAlerts = [];
  const webhookServer = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      receivedAlerts.push(JSON.parse(body));
      res.writeHead(204);
      res.end();
    });
  });
  await new Promise((resolve) => webhookServer.listen(0, "127.0.0.1", resolve));
  const { port } = webhookServer.address();

  try {
    writeFileSync(
      path.join(dir, "doctl"),
      `#!/bin/sh
echo '[{"id":"app-1","live_url":"https://app.example","spec":{"name":"kaneo-production"},"active_deployment":{"id":"dep-1","spec":{"services":[{"name":"kaneo","image":{"digest":"${DIGEST_A}"}}]}}}]'
`,
      { mode: 0o700 },
    );
    writeFileSync(
      path.join(dir, "docker"),
      `#!/bin/sh
echo "Name: $4"
echo "Digest: ${DIGEST_B}"
`,
      { mode: 0o700 },
    );
    writeFileSync(
      path.join(dir, "cosign"),
      `#!/bin/sh
if [ "$COSIGN_MODE" = "unsigned" ]; then
  echo "Error: no signatures found" >&2
  exit 1
elif [ "$COSIGN_MODE" = "invalid" ]; then
  echo "Error: no matching signatures" >&2
  exit 1
fi
echo "Verified OK"
`,
      { mode: 0o700 },
    );
    const ghOutput = path.join(dir, "github-output.txt");
    const canaryReport = path.join(dir, "canary.json");
    writeFileSync(
      canaryReport,
      JSON.stringify({
        ok: false,
        failures: ["WebSocket (/api/ws/user): HTTP 502"],
      }),
    );
    const baseEnv = {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_OUTPUT: ghOutput,
    };
    const script = path.join(import.meta.dirname, "rollback.mjs");

    const cap = spawnSync(
      process.execPath,
      [script, "capture-previous", "--github-output"],
      { encoding: "utf8", env: baseEnv },
    );
    assert.equal(cap.status, 0, cap.stderr);
    assert.equal(JSON.parse(cap.stdout).digest, DIGEST_A);

    const resRef = spawnSync(
      process.execPath,
      [script, "resolve-ref", GIT_SHA, "--github-output"],
      { encoding: "utf8", env: baseEnv },
    );
    assert.equal(resRef.status, 0, resRef.stderr);
    assert.equal(JSON.parse(resRef.stdout).digest, DIGEST_B);

    const verDigest = spawnSync(
      process.execPath,
      [script, "verify-digest", DIGEST_B, "--github-output"],
      { encoding: "utf8", env: baseEnv },
    );
    assert.equal(verDigest.status, 0, verDigest.stderr);

    const sigOk = spawnSync(
      process.execPath,
      [
        script,
        "verify-signature",
        `${DEFAULT_IMAGE_REPO}@${DIGEST_B}`,
        "--github-output",
      ],
      { encoding: "utf8", env: baseEnv },
    );
    assert.equal(sigOk.status, 0, sigOk.stderr);

    const sigUnsigned = spawnSync(
      process.execPath,
      [
        script,
        "verify-signature",
        `${DEFAULT_IMAGE_REPO}@${DIGEST_B}`,
        "--github-output",
      ],
      { encoding: "utf8", env: { ...baseEnv, COSIGN_MODE: "unsigned" } },
    );
    assert.equal(sigUnsigned.status, 0, sigUnsigned.stderr);
    assert.equal(JSON.parse(sigUnsigned.stdout).status, "unsigned");
    assert.match(sigUnsigned.stderr, /::notice::/);

    const sigInvalid = spawnSync(
      process.execPath,
      [script, "verify-signature", `${DEFAULT_IMAGE_REPO}@${DIGEST_B}`],
      { encoding: "utf8", env: { ...baseEnv, COSIGN_MODE: "invalid" } },
    );
    assert.notEqual(sigInvalid.status, 0);

    await execFileAsync(process.execPath, [script, "alert"], {
      encoding: "utf8",
      env: {
        ...baseEnv,
        CANARY_WEBHOOK: `http://127.0.0.1:${port}/hook`,
        ALERT_TITLE: "Post-deploy canary failed",
        DEPLOY_ENVIRONMENT: "production",
        PREVIOUS_DIGEST: DIGEST_A,
        TARGET_DIGEST: DIGEST_B,
        CANARY_REPORT_PATH: canaryReport,
      },
    });
    assert.equal(receivedAlerts.length, 1);
    assert.deepEqual(receivedAlerts[0].allowed_mentions, { parse: [] });
    assert.match(receivedAlerts[0].content, /WebSocket/);

    const outputText = readFileSync(ghOutput, "utf8");
    assert.match(outputText, new RegExp(`digest=${DIGEST_A}`));
    assert.match(outputText, new RegExp(`digest=${DIGEST_B}`));
    assert.match(outputText, /cosign_status=verified/);
    assert.match(outputText, /cosign_status=unsigned/);
  } finally {
    await new Promise((resolve) => webhookServer.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  }
});
