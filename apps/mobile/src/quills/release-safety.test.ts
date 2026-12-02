import { brand, brandText } from "@kaneo/branding";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { verifyAndroidArtifact } from "../../../../scripts/mobile/verify-android-artifact.mjs";

const require = createRequire(import.meta.url);
const {
  BILLING_PERMISSION,
  stripBillingPermission,
  applyIosReleaseSigning,
} = require("../../plugins/with-fork-mobile.js");

describe("mobile release branding and paywall safety", () => {
  it("resolves CLOUD_URL in client.ts to the fork cloud host instead of upstream Kaneo Cloud", () => {
    const clientSource = readFileSync(
      path.resolve(import.meta.dirname, "../lib/api/client.ts"),
      "utf8",
    );
    expect(clientSource).toMatch(
      /export\s+const\s+CLOUD_URL\s*=\s*brandText\(\s*["']https:\/\/cloud\.kaneo\.app["']\s*\)/,
    );
    const resolved = brandText("https://cloud.kaneo.app");
    expect(resolved).toBe(brand.clientUrl);
    expect(resolved).not.toMatch(/kaneo\.app/i);
  });

  it("keeps RevenueCat self-hosted unlock open when no API key is configured", () => {
    const purchasesSource = readFileSync(
      path.resolve(import.meta.dirname, "../lib/purchases.ts"),
      "utf8",
    );
    expect(purchasesSource).toMatch(
      /if\s*\(\s*!apiKey\s*\)\s*(?:\{\s*)?return\s+true\s*;/,
    );
  });

  it("strips transitive Play Billing permission cleanly and idempotently", () => {
    const baseManifest = {
      manifest: {
        $: { "xmlns:android": "http://schemas.android.com/apk/res/android" },
        "uses-permission": [
          { $: { "android:name": "android.permission.INTERNET" } },
          { $: { "android:name": BILLING_PERMISSION } },
        ],
      },
    };
    const once = stripBillingPermission(baseManifest);
    const twice = stripBillingPermission(once);
    const billingEntries = twice.manifest["uses-permission"].filter(
      (entry: { $?: Record<string, string> }) =>
        entry.$?.["android:name"] === BILLING_PERMISSION,
    );
    expect(twice.manifest.$["xmlns:tools"]).toBe(
      "http://schemas.android.com/tools",
    );
    expect(billingEntries).toHaveLength(1);
    expect(billingEntries[0].$["tools:node"]).toBe("remove");
  });

  it("scopes iOS manual signing strictly to the app target Release build config", () => {
    const appRelease = {
      name: "Release",
      buildSettings: {} as Record<string, string>,
    };
    const appDebug = {
      name: "Debug",
      buildSettings: {} as Record<string, string>,
    };
    const podBundleRelease = {
      name: "Release",
      buildSettings: {} as Record<string, string>,
    };
    const fakeProject = {
      getFirstTarget: () => ({
        firstTarget: { buildConfigurationList: "APP_LIST" },
      }),
      pbxXCConfigurationList: () => ({
        APP_LIST: {
          buildConfigurations: [
            { value: "APP_DEBUG" },
            { value: "APP_RELEASE" },
          ],
        },
      }),
      pbxXCBuildConfigurationSection: () => ({
        APP_DEBUG: appDebug,
        APP_RELEASE: appRelease,
        POD_RELEASE: podBundleRelease,
      }),
    };
    expect(
      applyIosReleaseSigning(fakeProject, {
        teamId: "TEAM123456",
        profileName: "Quills & AppStore",
      }),
    ).toBe(true);
    expect(appRelease.buildSettings).toEqual({
      CODE_SIGN_STYLE: "Manual",
      CODE_SIGN_IDENTITY: '"Apple Distribution"',
      DEVELOPMENT_TEAM: '"TEAM123456"',
      PROVISIONING_PROFILE_SPECIFIER: '"Quills & AppStore"',
    });
    expect(appDebug.buildSettings).toEqual({});
    expect(podBundleRelease.buildSettings).toEqual({});
  });

  it("verifies realistic Expo AndroidManifest.xml + strings.xml and rejects upstream/billing leaks", () => {
    const validManifest =
      '<manifest package="io.playbookmedia.quills"><application android:label="@string/app_name"/></manifest>';
    const validStrings =
      '<resources><string name="app_name">Quills</string></resources>';
    const expected = {
      androidPackage: "io.playbookmedia.quills",
      displayName: "Quills",
    };

    expect(() =>
      verifyAndroidArtifact(
        { manifestText: validManifest, stringsText: validStrings },
        expected,
      ),
    ).not.toThrow();

    expect(() =>
      verifyAndroidArtifact(
        {
          manifestText:
            '<manifest package="app.kaneo"><application android:label="@string/app_name"/></manifest>',
          stringsText: validStrings,
        },
        expected,
      ),
    ).toThrow(/Expected Android package/);

    expect(() =>
      verifyAndroidArtifact(
        {
          manifestText: validManifest,
          stringsText:
            '<resources><string name="app_name">Kaneo</string></resources>',
        },
        expected,
      ),
    ).toThrow(/app_name/);

    expect(() =>
      verifyAndroidArtifact(
        {
          manifestText: `<manifest package="io.playbookmedia.quills"><uses-permission android:name="${BILLING_PERMISSION}"/></manifest>`,
          stringsText: validStrings,
        },
        expected,
      ),
    ).toThrow(/BILLING/);
  });
});
