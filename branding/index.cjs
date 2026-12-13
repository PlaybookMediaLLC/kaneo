const brand = require("./config.json");
const upstreamName =
  /(^|[^A-Za-z0-9_.@])(?:Kaneo|KANEO)(?![A-Za-z0-9_]|\.[A-Za-z])/g;
const destinations = {
  "https://api.github.com/repos/usekaneo/kaneo": brand.releaseApiUrl,
  "https://github.com/usekaneo/kaneo": brand.repositoryUrl,
  "support@kaneo.app": brand.supportEmail,
  "https://kaneo.app/docs": brand.docsUrl,
  "https://cloud.kaneo.app": brand.clientUrl,
  "https://demo.kaneo.app": brand.clientUrl,
  "https://assets.kaneo.app": brand.assetsUrl,
  "https://kaneo.app": brand.publicUrl,
};

/** Apply only to application-owned copy, never user data or protocol values. */
function brandText(value) {
  const widgetPkg =
    brand.widgetNpmPackage ||
    (brand.npmScope ? `@${brand.npmScope}/widget` : "");
  if (!/kaneo/i.test(value) && !(widgetPkg && /@quills\/widget\b/.test(value)))
    return value;
  let result = value;
  for (const [source, target] of Object.entries(destinations)) {
    result = result.replace(
      new RegExp(
        source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9_.-])",
        "gi",
      ),
      () => target,
    );
  }
  for (const [host, destination] of Object.entries({
    "cloud.kaneo.app": brand.clientUrl,
    "demo.kaneo.app": brand.clientUrl,
    "assets.kaneo.app": brand.assetsUrl,
    "kaneo.app": brand.publicUrl,
  }))
    result = result.replace(
      new RegExp(
        "(^|[^A-Za-z0-9.@-])" +
          host.replaceAll(".", "\\.") +
          "(?![A-Za-z0-9.-])",
        "gi",
      ),
      (_match, prefix) => prefix + new URL(destination).host,
    );
  const examples = {
    "api.kaneo.example.com": "api.projects.example.com",
    "kaneo.example.com": "projects.example.com",
    "kaneo.example": "projects.example",
    "your-kaneo-instance.com": "projects.example.com",
    "your-kaneo-host": "your-project-host",
    "kaneo-your-team": "project-manager-your-team",
    "https://example.com/webhooks/kaneo":
      "https://example.com/webhooks/project-manager",
    "kaneo CLI": "CLI",
    "kaneo command": "CLI command",
  };
  for (const [source, target] of Object.entries(examples))
    result = result.split(source).join(target);
  result = result.split("ghcr.io/usekaneo").join(brand.imageBase);
  const repository =
    brand.repositoryId ||
    new URL(brand.repositoryUrl).pathname.replace(/^\/|\/$/g, "") ||
    "OWNER/REPOSITORY";
  result = result.split("usekaneo/kaneo").join(repository);
  if (brand.npmScope || widgetPkg)
    result = result
      .split("\n")
      .map((line) => {
        if (/pnpm[^\n]*--filter|workspace:\*/.test(line)) return line;
        let next = line;
        if (brand.npmScope)
          next = next.replace(
            /@kaneo\/(mcp|cli|planka-import|plugin-sdk|config)\b/g,
            (_match, name) => `@${brand.npmScope}/${name}`,
          );
        if (widgetPkg) next = next.replace(/@quills\/widget\b/g, widgetPkg);
        return next;
      })
      .join("\n");
  return result.replace(upstreamName, (_match, prefix) => prefix + brand.name);
}

/** Preserve catalog keys and interpolation tokens. */
function brandResources(value) {
  if (typeof value === "string") {
    return value
      .split(/(\{\{.*?\}\})/g)
      .map((part) => (part.startsWith("{{") ? part : brandText(part)))
      .join("");
  }
  if (Array.isArray(value)) return value.map(brandResources);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        brandResources(
          typeof child === "string" &&
            (key === "webhookPlaceholder" || key === "webhookUrlPlaceholder")
            ? child.replace(/\/webhooks\/kaneo\b/g, "/webhooks/project-manager")
            : child,
        ),
      ]),
    );
  }
  return value;
}

function instanceName(value) {
  const name = value?.trim();
  return !name || /^kaneo$/i.test(name) ? brand.name : name;
}

exports.brand = brand;
exports.brandText = brandText;
exports.brandResources = brandResources;
exports.instanceName = instanceName;

const FORBIDDEN_BRAND_RE =
  /PRODUCT_NAME|OWNER|kaneo|caneo|kenya|example|invalid|placeholder/i;
const IOS_BUNDLE_ID_RE = /^[a-zA-Z][a-zA-Z0-9-]*(\.[a-zA-Z0-9-]+)+$/;
const ANDROID_PACKAGE_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const REQUIRED_MOBILE_ASSETS = [
  "apps/mobile/assets/brand/logo-dark.svg",
  "apps/mobile/assets/brand/logo-light.svg",
  "apps/mobile/assets/images/icon.png",
  "apps/mobile/assets/images/android-icon-background.png",
  "apps/mobile/assets/images/android-icon-foreground.png",
  "apps/mobile/assets/images/android-icon-monochrome.png",
  "apps/mobile/assets/images/notification-icon.png",
  "apps/mobile/assets/images/splash-icon.png",
  "apps/mobile/assets/images/splash-icon-dark.png",
];

function assertMobileToken(value, pattern, label) {
  if (
    typeof value !== "string" ||
    !pattern.test(value) ||
    FORBIDDEN_BRAND_RE.test(value)
  )
    throw new Error(`Set a fork-owned ${label} in branding/config.json`);
}

function assertMobileIdentifier(value, pattern, label) {
  if (value === "app.kaneo")
    throw new Error(`Set a fork-owned ${label} in branding/config.json`);
  assertMobileToken(value, pattern, label);
}

function assertMobileIdentity(mobile) {
  if (
    !mobile.displayName?.trim() ||
    /[<>\r\n]/.test(mobile.displayName) ||
    FORBIDDEN_BRAND_RE.test(mobile.displayName)
  )
    throw new Error(
      "Set an approved mobile.displayName in branding/config.json",
    );
  assertMobileToken(mobile.slug, /^[a-z0-9][a-z0-9-]*$/, "mobile.slug");
  assertMobileToken(mobile.scheme, /^[a-z][a-z0-9+.-]*$/, "mobile.scheme");
  assertMobileIdentifier(
    mobile.iosBundleIdentifier,
    IOS_BUNDLE_ID_RE,
    "mobile.iosBundleIdentifier",
  );
  assertMobileIdentifier(
    mobile.androidPackage,
    ANDROID_PACKAGE_RE,
    "mobile.androidPackage",
  );
}

function assertMobileVersions(mobile) {
  if (!/^\d+\.\d+\.\d+$/.test(mobile.version || ""))
    throw new Error("Set a semver mobile.version in branding/config.json");
  if (!/^\d+(\.\d+)*$/.test(String(mobile.iosBuildNumber ?? "")))
    throw new Error(
      "Set a numeric mobile.iosBuildNumber in branding/config.json",
    );
  if (
    !Number.isInteger(mobile.androidVersionCode) ||
    mobile.androidVersionCode < 1
  )
    throw new Error(
      "Set a positive integer mobile.androidVersionCode in branding/config.json",
    );
  if (!mobile.playStoreUrl) return;
  let parsedPlayUrl;
  try {
    parsedPlayUrl = new URL(mobile.playStoreUrl);
  } catch {
    throw new Error("Set a fork-owned mobile.playStoreUrl or null");
  }
  if (
    parsedPlayUrl.origin !== "https://play.google.com" ||
    parsedPlayUrl.pathname !== "/store/apps/details" ||
    parsedPlayUrl.searchParams.get("id") !== mobile.androidPackage
  )
    throw new Error("Set a fork-owned mobile.playStoreUrl or null");
}

function assertMobileAssetsApproved() {
  for (const target of REQUIRED_MOBILE_ASSETS) {
    const entry = brand.assets.find(
      (item) => item.approved && item.target === target,
    );
    if (!entry || !/^[a-f0-9]{64}$/i.test(entry.sha256 || ""))
      throw new Error(`Approve replacement mobile asset: ${target}`);
  }
}

function assertNoRevenueCatKeys(env) {
  if (
    env?.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.trim() ||
    env?.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY?.trim()
  )
    throw new Error(
      "RevenueCat keys must remain unset in fork mobile builds so no paywall is shown",
    );
}

function assertMobileReleaseBrand(env = process.env) {
  const mobile = brand.mobile;
  if (!mobile || typeof mobile !== "object")
    throw new Error("Configure branding/config.json mobile release metadata");
  assertMobileIdentity(mobile);
  assertMobileVersions(mobile);
  assertMobileAssetsApproved();
  assertNoRevenueCatKeys(env);
}
exports.assertMobileReleaseBrand = assertMobileReleaseBrand;

function assertReleaseBrand() {
  if (
    !brand.name.trim() ||
    /[<>\r\n]|PRODUCT_NAME|kaneo|caneo|kenya/i.test(brand.name)
  )
    throw new Error("Set an approved product name in branding/config.json");
  for (const field of [
    "publicUrl",
    "clientUrl",
    "docsUrl",
    "supportUrl",
    "assetsUrl",
    "repositoryUrl",
    "releaseApiUrl",
  ]) {
    const url = new URL(brand[field]);
    if (
      url.protocol !== "https:" ||
      url.hostname.endsWith(".invalid") ||
      /kaneo|caneo|kenya/i.test(url.href)
    )
      throw new Error(`Set an approved HTTPS destination: ${field}`);
  }
  if (
    !/^ghcr\.io\/[a-z0-9][a-z0-9._/-]*$/.test(brand.imageBase) ||
    /OWNER|PRODUCT_NAME/.test(brand.imageBase)
  )
    throw new Error("Set a fork-owned imageBase");
  if (
    !brand.mcpRegistryName ||
    /OWNER|PRODUCT_NAME|usekaneo|kaneo/i.test(brand.mcpRegistryName)
  )
    throw new Error("Set a fork-owned mcpRegistryName");
  if (
    brand.appStoreUrl &&
    (!brand.appStoreUrl.startsWith("https://apps.apple.com/") ||
      /id6828574501/.test(brand.appStoreUrl))
  )
    throw new Error("Set a fork-owned appStoreUrl or null");
  if (
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(brand.supportEmail) ||
    /\.invalid$|kaneo|caneo|kenya/i.test(brand.supportEmail)
  )
    throw new Error("Set an approved supportEmail");
  assertMobileReleaseBrand();
}
exports.assertReleaseBrand = assertReleaseBrand;

function assertPackageBrand() {
  assertReleaseBrand();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(brand.npmScope))
    throw new Error("Set a fork-owned npmScope before publishing packages");
}
exports.assertPackageBrand = assertPackageBrand;

/** i18next can expose a missing key; retain lookup keys but keep fallback display branded. */
function missingTranslation(key, defaultValue) {
  return defaultValue ?? key.replace(/kaneo|caneo|kenya/gi, () => brand.name);
}
exports.missingTranslation = missingTranslation;

/** Version approved public artwork so existing clients cannot reuse upstream images. */
function brandAssetUrl(target) {
  const asset = brand.assets.find(
    (item) => item.approved && item.target === target,
  );
  if (!asset) return undefined;
  const relative = target
    .replace(/^apps\/(?:web|site)\/public\//, "")
    .replace(/^apps\/docs\//, "")
    .replace(/(^|\/)kaneo-/g, "$1product-");
  return `/${relative}?brand=${asset.sha256}`;
}
exports.brandAssetUrl = brandAssetUrl;
