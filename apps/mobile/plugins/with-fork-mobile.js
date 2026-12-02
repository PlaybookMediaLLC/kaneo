const {
  withAndroidManifest,
  withXcodeProject,
} = require("expo/config-plugins");

const BILLING_PERMISSION = "com.android.vending.BILLING";
const TOOLS_XMLNS = "http://schemas.android.com/tools";

/**
 * Upstream depends on `react-native-purchases` for its self-hosted unlock.
 * Fork builds keep RevenueCat disabled (no paywall), so explicitly strip the
 * transitive Play Billing permission to avoid Google Play Console IAP prompts.
 */
function stripBillingPermission(manifest) {
  const root = manifest.manifest ?? {};
  root.$ = { ...root.$, "xmlns:tools": TOOLS_XMLNS };
  const permissions = Array.isArray(root["uses-permission"])
    ? [...root["uses-permission"]]
    : [];
  const existingIndex = permissions.findIndex(
    (entry) => entry?.$?.["android:name"] === BILLING_PERMISSION,
  );
  const removal = {
    $: {
      "android:name": BILLING_PERMISSION,
      "tools:node": "remove",
    },
  };
  if (existingIndex >= 0) {
    permissions[existingIndex] = removal;
  } else {
    permissions.push(removal);
  }
  return {
    ...manifest,
    manifest: {
      ...root,
      "uses-permission": permissions,
    },
  };
}

function quoteXcodeValue(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Scopes manual App Store signing to the app target's Release build configuration
 * only, preventing CocoaPods resource bundle targets from failing with
 * "<Target> does not support provisioning profiles".
 */
function applyIosReleaseSigning(project, options) {
  const target = project.getFirstTarget()?.firstTarget;
  if (!target?.buildConfigurationList) return false;
  const lists = project.pbxXCConfigurationList();
  const list = lists?.[target.buildConfigurationList];
  const buildConfigs = project.pbxXCBuildConfigurationSection();
  let updated = false;
  for (const ref of list?.buildConfigurations ?? []) {
    const entry = buildConfigs?.[ref.value];
    if (!entry || entry.name !== "Release" || !entry.buildSettings) continue;
    entry.buildSettings.CODE_SIGN_STYLE = "Manual";
    entry.buildSettings.CODE_SIGN_IDENTITY = '"Apple Distribution"';
    entry.buildSettings.DEVELOPMENT_TEAM = quoteXcodeValue(options.teamId);
    entry.buildSettings.PROVISIONING_PROFILE_SPECIFIER = quoteXcodeValue(
      options.profileName,
    );
    updated = true;
  }
  return updated;
}

function withIosTargetSigning(config) {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const profileName = process.env.IOS_PROVISIONING_PROFILE_NAME?.trim();
  if (!teamId || !profileName) return config;
  return withXcodeProject(config, (cfg) => {
    const updated = applyIosReleaseSigning(cfg.modResults, {
      teamId,
      profileName,
    });
    if (!updated) {
      throw new Error(
        "with-fork-mobile: failed to apply target-scoped iOS Release signing",
      );
    }
    return cfg;
  });
}

function withForkMobile(config) {
  const withAndroid = withAndroidManifest(config, (cfg) => {
    cfg.modResults = stripBillingPermission(cfg.modResults);
    return cfg;
  });
  return withIosTargetSigning(withAndroid);
}

module.exports = withForkMobile;
module.exports.BILLING_PERMISSION = BILLING_PERMISSION;
module.exports.stripBillingPermission = stripBillingPermission;
module.exports.applyIosReleaseSigning = applyIosReleaseSigning;
