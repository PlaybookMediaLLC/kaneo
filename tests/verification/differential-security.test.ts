import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { verifyGiteaSignature } from "../../apps/api/src/plugins/gitea/utils/verify-signature";
import { verifyTangledSignature } from "../../apps/api/src/plugins/tangled/utils/verify-signature";
import { solvePowChallenge } from "../../packages/quills-react-native/src/pow";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function countLeadingZeroBits(buf: Uint8Array): number {
  let count = 0;
  for (const byte of buf) {
    if (byte === 0) {
      count += 8;
      continue;
    }
    for (let bit = 7; bit >= 0; bit -= 1) {
      if ((byte & (1 << bit)) === 0) count += 1;
      else return count;
    }
  }
  return count;
}

describe("Cross-SDK Proof-of-Work Differential Verification", () => {
  const vectorDoc = JSON.parse(
    readFileSync(
      resolve(ROOT, "verification/vectors/pow-vectors.json"),
      "utf8",
    ),
  ) as { vectors: Array<{ token: string; difficulty: number }> };

  it("produces solutions accepted by independent SHA-256 bit-boundary reference verifier across all golden vectors", async () => {
    expect(vectorDoc.vectors.length).toBeGreaterThanOrEqual(6);
    for (const { token, difficulty } of vectorDoc.vectors) {
      const nonce = await solvePowChallenge(token, difficulty);
      expect(
        nonce,
        `Expected PoW solution for ${token} @ ${difficulty}`,
      ).not.toBeNull();
      const digest = createHash("sha256")
        .update(`${token}:${nonce}`, "utf8")
        .digest();
      expect(countLeadingZeroBits(digest)).toBeGreaterThanOrEqual(difficulty);
    }
  });

  it("rejects out-of-range difficulties uniformly", async () => {
    expect(await solvePowChallenge("token", 0)).toBeNull();
    expect(await solvePowChallenge("token", -5)).toBeNull();
    expect(await solvePowChallenge("token", 25)).toBeNull();
  });
});

describe("Cross-Forge HMAC Signature Differential Security Suite", () => {
  const secret = "differential-webhook-secret-32chars-minimum";
  const payloads = [
    '{"action":"opened","issue":{"number":1}}',
    '{"unicode":"π🚀日本語","nested":[1,2,3]}',
    "",
  ];

  it("accepts valid SHA-256 HMAC signatures and rejects identical adversarial mutations uniformly across Gitea and Tangled verifiers", () => {
    for (const body of payloads) {
      const rawBytes = Buffer.from(body, "utf8");
      const expectedHex = createHmac("sha256", secret)
        .update(rawBytes)
        .digest("hex");
      const prefixed = `sha256=${expectedHex}`;

      expect(verifyGiteaSignature(body, secret, expectedHex)).toBe(true);
      expect(verifyGiteaSignature(body, secret, prefixed)).toBe(true);
      expect(verifyTangledSignature(rawBytes, secret, prefixed)).toBe(true);
      expect(
        verifyTangledSignature(
          rawBytes,
          secret,
          prefixed.toUpperCase().replace("SHA256=", "sha256="),
        ),
      ).toBe(true);

      const adversarialSignatures = [
        "",
        "not-hex-at-all",
        expectedHex.slice(0, 62),
        `${expectedHex}00`,
        `${expectedHex.slice(0, 62)}zz`,
        `${expectedHex} trailing-garbage`,
        `sha256=${expectedHex.slice(0, 63)}`,
        `sha256=${expectedHex}00`,
        `sha256=${expectedHex.slice(0, 62)}zz`,
        `sha256=${"0".repeat(64)}`,
        "0".repeat(64),
      ];

      for (const badSig of adversarialSignatures) {
        expect(
          verifyGiteaSignature(body, secret, badSig),
          `Gitea verifier must reject "${badSig}"`,
        ).toBe(false);
        expect(
          verifyTangledSignature(rawBytes, secret, badSig),
          `Tangled verifier must reject "${badSig}"`,
        ).toBe(false);
      }

      // Empty secret must fail closed on both verifiers, even when the caller supplies
      // a valid HMAC computed with an empty secret string.
      const emptySecretHex = createHmac("sha256", "")
        .update(rawBytes)
        .digest("hex");
      const emptySecretPrefixed = `sha256=${emptySecretHex}`;
      expect(verifyGiteaSignature(body, "", prefixed)).toBe(false);
      expect(verifyGiteaSignature(body, "", emptySecretPrefixed)).toBe(false);
      expect(verifyTangledSignature(rawBytes, "", prefixed)).toBe(false);
      expect(verifyTangledSignature(rawBytes, "", emptySecretPrefixed)).toBe(
        false,
      );
      expect(verifyGiteaSignature(body, secret, undefined)).toBe(false);
      expect(verifyTangledSignature(rawBytes, secret, undefined)).toBe(false);
    }
  });
});
