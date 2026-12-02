const { brand, brandResources, brandText } = require("./index.cjs");

const omittedDocs = new Set([
  "core/deployments/railway",
  "core/installation/drim",
  "core/installation/drim-migration",
]);

function isOmittedDoc(page) {
  return (
    omittedDocs.has(page) ||
    (!brand.npmScope && page === "core/integrations/mcp")
  );
}

function brandDocsConfig(config) {
  const result = brandResources(config);
  if (/kaneo/i.test(JSON.stringify(config.analytics ?? {})))
    delete result.analytics;
  if (/kaneo/i.test(JSON.stringify(config.integrations?.plausible ?? {})))
    delete result.integrations.plausible;
  if (/usekaneo/i.test(result.footer?.socials?.x ?? ""))
    delete result.footer.socials.x;
  if (/usekaneo/i.test(result.seo?.metatags?.["twitter:site"] ?? ""))
    delete result.seo.metatags["twitter:site"];
  function navigation(value) {
    if (Array.isArray(value))
      return value
        .filter((item) => !isOmittedDoc(item))
        .map(navigation)
        .filter((item) => !item?.pages || item.pages.length);
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, navigation(child)]),
      );
    return value;
  }
  result.navigation = navigation(result.navigation);
  return result;
}

function headingSlug(text) {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function mapOutsideCodeFences(text, transformLine) {
  let fenceChar = null;
  let fenceLength = 0;
  return text
    .split("\n")
    .map((line) => {
      const openOrClose = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (openOrClose) {
        const marker = openOrClose[1];
        if (!fenceChar) {
          fenceChar = marker[0];
          fenceLength = marker.length;
          return line;
        }
        if (
          marker[0] === fenceChar &&
          marker.length >= fenceLength &&
          /^\s*$/.test(line.slice(openOrClose[0].length))
        ) {
          fenceChar = null;
          fenceLength = 0;
          return line;
        }
      }
      return fenceChar ? line : transformLine(line);
    })
    .join("\n");
}

function brandMarkdown(source) {
  const markdown = brand.npmScope
    ? source
    : source.replace(/\n## Install with npm[\s\S]*?(?=\n## |$)/g, "");
  const anchorMap = new Map();
  mapOutsideCodeFences(markdown, (line) => {
    const match = line.match(/^#{1,6}\s+(.+)$/);
    if (match) {
      const rawHeading = match[1].trim();
      const brandedHeading = brandText(rawHeading);
      if (brandedHeading !== rawHeading) {
        const fromSlug = headingSlug(rawHeading);
        const toSlug = headingSlug(brandedHeading);
        if (fromSlug && toSlug && fromSlug !== toSlug) {
          anchorMap.set(fromSlug, toSlug);
        }
      }
    }
    return line;
  });
  const playStoreUrl = brand.mobile?.playStoreUrl ?? null;
  const storeLine =
    brand.appStoreUrl && playStoreUrl
      ? `Download the mobile app from the [App Store](${brand.appStoreUrl}) or [Google Play](${playStoreUrl}).`
      : brand.appStoreUrl
        ? `Download the mobile app from the [App Store](${brand.appStoreUrl}).`
        : playStoreUrl
          ? `Download the mobile app from [Google Play](${playStoreUrl}).`
          : "Mobile app distribution is supplied by your instance operator.";
  const branded = brandText(
    markdown
      .replace(/^.*id6828574501.*$/gm, storeLine)
      .replace(
        /Connecting to a self-hosted server is a one-time \$9\.99 purchase[\s\S]*?(?=\n\nThe app is open source|\n## |$)/,
        "Connecting the app to a self-hosted server is included at no extra cost, with no in-app purchase or paywall.",
      )
      .replace(/\n## Install with Homebrew[\s\S]*?(?=\n## |$)/g, "")
      .replace(
        /^.*https:\/\/github\.com\/usekaneo\/homebrew-tap.*(?:\n|$)/gm,
        "",
      )
      .replace(
        /<Card\b[^>]*href=["'][^"']*(?:installation\/drim|deployments\/railway)[^"']*["'][^>]*>[\s\S]*?<\/Card>/g,
        "",
      )
      .replace(
        /^.*\]\([^)]*\/(?:installation\/drim(?:-migration)?|deployments\/railway)[^)]*\).*(?:\n|$)/gm,
        "",
      ),
  );
  if (anchorMap.size === 0) return branded;
  return mapOutsideCodeFences(branded, (line) =>
    line.replace(/\]\(#([^)\s]+)\)/g, (match, fragment) => {
      const mapped = anchorMap.get(fragment);
      return mapped ? `](#${mapped})` : match;
    }),
  );
}

exports.omittedDocs = omittedDocs;
exports.isOmittedDoc = isOmittedDoc;
exports.brandDocsConfig = brandDocsConfig;
exports.brandMarkdown = brandMarkdown;
