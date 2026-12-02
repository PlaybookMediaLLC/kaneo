#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const { brand } = require(path.join(root, "branding/index.cjs"));

const BILLING_PERMISSION = "com.android.vending.BILLING";

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Validates merged AndroidManifest.xml (and optional res/values/strings.xml)
 * or `aapt2 dump badging` + `aapt2 dump permissions` output.
 */
export function verifyAndroidArtifact(input, expected) {
  const { manifestText, stringsText, badgingText } = input;
  const packageSource = badgingText ?? manifestText ?? "";
  assert.ok(
    packageSource.includes(`package="${expected.androidPackage}"`) ||
      packageSource.includes(`package: name='${expected.androidPackage}'`),
    `Expected Android package ${expected.androidPackage} in artifact`,
  );
  assert.ok(
    !packageSource.includes('package="app.kaneo"') &&
      !packageSource.includes("package: name='app.kaneo'"),
    "Android release artifact must not use upstream package app.kaneo",
  );
  assert.ok(
    !(manifestText ?? "").includes(BILLING_PERMISSION),
    `Android release artifact must not request ${BILLING_PERMISSION}`,
  );
  if (!expected.displayName) return;
  if (stringsText !== undefined) {
    const escaped = escapeXml(expected.displayName);
    assert.ok(
      stringsText.includes(`<string name="app_name">${escaped}</string>`),
      `Expected <string name="app_name">${escaped}</string> in strings.xml`,
    );
  } else if (badgingText !== undefined) {
    assert.ok(
      badgingText.includes(`application-label:'${expected.displayName}'`),
      `Expected application-label:'${expected.displayName}' in aapt2 badging`,
    );
  }
}

function flagValue(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function readArtifactInputs(args) {
  const manifestPath = flagValue(args, "--manifest-file");
  if (manifestPath) {
    const stringsPath = flagValue(args, "--strings-file");
    return {
      manifestText: readFileSync(manifestPath, "utf8"),
      stringsText: stringsPath ? readFileSync(stringsPath, "utf8") : undefined,
    };
  }
  const apkPath = flagValue(args, "--apk");
  if (apkPath) {
    return {
      badgingText: execFileSync("aapt2", ["dump", "badging", apkPath], {
        encoding: "utf8",
      }),
      manifestText: execFileSync("aapt2", ["dump", "permissions", apkPath], {
        encoding: "utf8",
      }),
    };
  }
  throw new Error(
    "Usage: verify-android-artifact.mjs (--manifest-file <path> [--strings-file <path>] | --apk <path>)",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const inputs = readArtifactInputs(process.argv.slice(2));
  verifyAndroidArtifact(inputs, {
    androidPackage: brand.mobile.androidPackage,
    displayName: brand.mobile.displayName,
  });
  console.log(
    `Android artifact OK: ${brand.mobile.androidPackage} (${brand.mobile.displayName}), no billing permission`,
  );
}
