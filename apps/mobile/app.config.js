const {
  brand,
  brandText,
  assertReleaseBrand,
  assertMobileReleaseBrand,
} = require("@kaneo/branding");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

function isReleaseBuild(env) {
  return (
    env.EAS_BUILD === "true" ||
    env.MOBILE_RELEASE_BUILD === "1" ||
    env.NODE_ENV === "production"
  );
}

function loadNativeAssetReplacements(env) {
  if (!isReleaseBuild(env) && env.BRAND_NATIVE_ASSETS !== "1") return {};
  return JSON.parse(
    execFileSync(
      process.execPath,
      [path.join(__dirname, "../../scripts/branding/native-assets.mjs")],
      { encoding: "utf8" },
    ),
  );
}

function replaceAssets(value, replacements) {
  if (typeof value === "string") return replacements[value] ?? value;
  if (Array.isArray(value))
    return value.map((item) => replaceAssets(item, replacements));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        replaceAssets(child, replacements),
      ]),
    );
  }
  return value;
}

function brandPhotoPermission(raw, displayName) {
  const branded = brandText(raw);
  if (
    displayName &&
    branded.toLowerCase().startsWith(brand.name.toLowerCase())
  ) {
    return `${displayName}${branded.slice(brand.name.length)}`;
  }
  return branded;
}

function brandPlugins(plugins, replacements, displayName) {
  const mapped = replaceAssets(plugins ?? [], replacements).map((plugin) =>
    Array.isArray(plugin) && plugin[0] === "expo-image-picker"
      ? [
          plugin[0],
          {
            ...plugin[1],
            photosPermission: brandPhotoPermission(
              plugin[1].photosPermission,
              displayName,
            ),
          },
        ]
      : plugin,
  );
  if (!mapped.includes("./plugins/with-fork-mobile")) {
    mapped.push("./plugins/with-fork-mobile");
  }
  return mapped;
}

function resolveVersionCode(env, fallback) {
  const raw = env.MOBILE_ANDROID_VERSION_CODE?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("MOBILE_ANDROID_VERSION_CODE must be a positive integer");
  }
  return parsed;
}

function resolveIosBuildNumber(env, fallback) {
  const raw = env.MOBILE_IOS_BUILD_NUMBER?.trim();
  if (!raw) return String(fallback);
  if (!/^\d+(\.\d+)*$/.test(raw)) {
    throw new Error("MOBILE_IOS_BUILD_NUMBER must be numeric");
  }
  return raw;
}

function buildSchemeList(primaryScheme, upstreamScheme) {
  const upstreamList = Array.isArray(upstreamScheme)
    ? upstreamScheme
    : upstreamScheme
      ? [upstreamScheme]
      : [];
  return [...new Set([primaryScheme, ...upstreamList])];
}

function buildExtra(baseExtra, easProjectId) {
  if (!easProjectId) return baseExtra;
  return {
    ...baseExtra,
    eas: { ...baseExtra?.eas, projectId: easProjectId },
  };
}

module.exports = ({ config }) => {
  const env = process.env;
  const mobile = brand.mobile;
  if (isReleaseBuild(env)) {
    assertReleaseBrand();
    assertMobileReleaseBrand(env);
  }
  const replacements = loadNativeAssetReplacements(env);
  const branded = replaceAssets(config, replacements);
  return {
    ...config,
    ...branded,
    name: mobile.displayName,
    slug: mobile.slug,
    version: mobile.version,
    scheme: buildSchemeList(mobile.scheme, config.scheme),
    ios: {
      ...branded.ios,
      bundleIdentifier: mobile.iosBundleIdentifier,
      buildNumber: resolveIosBuildNumber(env, mobile.iosBuildNumber),
    },
    android: {
      ...branded.android,
      package: mobile.androidPackage,
      versionCode: resolveVersionCode(env, mobile.androidVersionCode),
    },
    extra: buildExtra(branded.extra, mobile.easProjectId),
    plugins: brandPlugins(config.plugins, replacements, mobile.displayName),
  };
};
