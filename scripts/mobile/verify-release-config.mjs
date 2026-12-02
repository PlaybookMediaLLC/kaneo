#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const { brand, assertMobileReleaseBrand } = require(
  path.join(root, "branding/index.cjs"),
);

const NATIVE_ASSET_CACHE = path.join(root, ".cache/native-branding");

function evaluateViaExpoCli() {
  const output = execFileSync(
    "pnpm",
    ["--filter", "@kaneo/mobile", "exec", "expo", "config", "--json"],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        MOBILE_RELEASE_BUILD: "1",
        EXPO_PUBLIC_REVENUECAT_IOS_KEY: "",
        EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: "",
      },
    },
  );
  return JSON.parse(output);
}

const MOBILE_DIR = path.join(root, "apps/mobile");

function assertApprovedNativePath(value, label) {
  assert.equal(typeof value, "string", `${label} must be a string path`);
  const resolved = path.resolve(MOBILE_DIR, value);
  assert.ok(
    resolved.startsWith(NATIVE_ASSET_CACHE + path.sep),
    `${label} must resolve to approved native branding cache, got: ${value}`,
  );
  assert.ok(existsSync(resolved), `${label} file does not exist: ${resolved}`);
}

function findPluginConfig(plugins, name) {
  const entry = plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === name,
  );
  return entry?.[1] ?? null;
}

function assertEvaluatedAssets(evaluated) {
  assertApprovedNativePath(evaluated.icon, "expo.icon");
  assertApprovedNativePath(evaluated.ios.icon, "expo.ios.icon");
  assertApprovedNativePath(
    evaluated.android.adaptiveIcon.foregroundImage,
    "expo.android.adaptiveIcon.foregroundImage",
  );
  assertApprovedNativePath(
    evaluated.android.adaptiveIcon.backgroundImage,
    "expo.android.adaptiveIcon.backgroundImage",
  );
  assertApprovedNativePath(
    evaluated.android.adaptiveIcon.monochromeImage,
    "expo.android.adaptiveIcon.monochromeImage",
  );
  const splash = findPluginConfig(evaluated.plugins, "expo-splash-screen");
  assert.ok(splash, "expo-splash-screen plugin must remain configured");
  assertApprovedNativePath(splash.image, "expo-splash-screen.image");
  assertApprovedNativePath(splash.dark?.image, "expo-splash-screen.dark.image");
  const notifications = findPluginConfig(
    evaluated.plugins,
    "expo-notifications",
  );
  assert.ok(notifications, "expo-notifications plugin must remain configured");
  assertApprovedNativePath(notifications.icon, "expo-notifications.icon");
}

/**
 * Evaluates apps/mobile/app.config.js through real `expo config --json` with
 * MOBILE_RELEASE_BUILD=1 (immune to Expo SDK 58's NODE_ENV overwrite) and
 * asserts identifiers, permissions, fork plugin, and approved native artwork.
 */
export function verifyReleaseConfig() {
  const evaluated = evaluateViaExpoCli();
  const mobile = brand.mobile;
  assert.equal(evaluated.name, mobile.displayName);
  assert.equal(evaluated.slug, mobile.slug);
  assert.equal(evaluated.version, mobile.version);
  assert.equal(evaluated.ios.bundleIdentifier, mobile.iosBundleIdentifier);
  assert.equal(evaluated.android.package, mobile.androidPackage);
  assert.notEqual(evaluated.ios.bundleIdentifier, "app.kaneo");
  assert.notEqual(evaluated.android.package, "app.kaneo");
  assert.ok(
    Array.isArray(evaluated.scheme) && evaluated.scheme.includes(mobile.scheme),
    "expo.scheme must include the fork scheme",
  );
  assert.ok(
    evaluated.plugins.includes("./plugins/with-fork-mobile"),
    "with-fork-mobile plugin must be registered",
  );
  const picker = findPluginConfig(evaluated.plugins, "expo-image-picker");
  assert.ok(picker, "expo-image-picker plugin must remain configured");
  assert.doesNotMatch(
    picker.photosPermission,
    /kaneo/i,
    "photo permission prompt must not mention upstream brand",
  );
  assert.ok(
    picker.photosPermission.startsWith(mobile.displayName),
    `photo permission prompt must start with ${mobile.displayName}`,
  );
  assertEvaluatedAssets(evaluated);
  return evaluated;
}

export function runNegativeSelfTests() {
  const originalIos = brand.mobile.iosBundleIdentifier;
  const originalAndroid = brand.mobile.androidPackage;
  const originalPlayUrl = brand.mobile.playStoreUrl;
  try {
    brand.mobile.iosBundleIdentifier = "app.kaneo";
    assert.throws(() => assertMobileReleaseBrand({}), /iosBundleIdentifier/);
    brand.mobile.iosBundleIdentifier = originalIos;

    brand.mobile.androidPackage = "app.kaneo";
    assert.throws(() => assertMobileReleaseBrand({}), /androidPackage/);
    brand.mobile.androidPackage = originalAndroid;

    brand.mobile.playStoreUrl = `https://play.google.com/store/apps/details?id=${originalAndroid}.evil`;
    assert.throws(() => assertMobileReleaseBrand({}), /playStoreUrl/);
    brand.mobile.playStoreUrl = originalPlayUrl;

    assert.throws(
      () =>
        assertMobileReleaseBrand({
          EXPO_PUBLIC_REVENUECAT_IOS_KEY: "appl_test_key",
        }),
      /RevenueCat/,
    );
    assert.throws(
      () =>
        assertMobileReleaseBrand({
          EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: "goog_test_key",
        }),
      /RevenueCat/,
    );
  } finally {
    brand.mobile.iosBundleIdentifier = originalIos;
    brand.mobile.androidPackage = originalAndroid;
    brand.mobile.playStoreUrl = originalPlayUrl;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const evaluated = verifyReleaseConfig();
  if (process.argv.includes("--self-test")) {
    runNegativeSelfTests();
  }
  console.log(
    `Mobile release config OK (via expo config --json): ${evaluated.name} (${evaluated.ios.bundleIdentifier} / ${evaluated.android.package} v${evaluated.version})`,
  );
}
