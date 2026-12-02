// Checks every external link in the built site (out/) resolves, and that no internal link
// points at a retired page. Fails on DNS errors, connection errors and 404/410; other
// statuses (403, 429, 5xx) are reported but pass, since some sites refuse automated requests.
// Usage: node scripts/check-links.mjs   (after `pnpm build`)
import { lookup } from "node:dns/promises";
import { brand } from "@kaneo/branding";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../out", import.meta.url));
const redirects = readFileSync(path.join(out, "_redirects"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => line.split(" ")[0]);

function* pages(dir) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) yield* pages(file);
    else if (name.endsWith(".html")) yield file;
  }
}

// The brand's own hosts are this site and the app, not external links: check-seo.mjs checks the
// site's internal links, and the hosts resolve once DNS is set up at the cutover.
const ownHosts = new Set(
  [brand.publicUrl, brand.clientUrl, brand.docsUrl].map(
    (url) => new URL(url).host,
  ),
);

const external = new Map();
const retired = new Set();
for (const file of pages(out)) {
  const html = readFileSync(file, "utf8");
  // Retired pages carry only their own refresh, so they are not checked for links.
  if (html.includes('http-equiv="refresh"')) continue;
  for (const [, url] of html.matchAll(/\shref="([^"#]+)"/g)) {
    // Example addresses in self-hosting docs are not links to check.
    if (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url)) continue;
    if (/^https?:\/\//.test(url)) {
      if (ownHosts.has(new URL(url).host)) continue;
      if (!external.has(url)) external.set(url, path.relative(out, file));
    } else if (redirects.includes(url.replace(/\/$/, "")))
      retired.add(`${url} (in ${path.relative(out, file)})`);
  }
}

const hosts = [
  ...new Set([...external.keys()].map((url) => new URL(url).host)),
];
const deadHosts = new Set();
await Promise.all(
  hosts.map((host) =>
    lookup(host).catch(() => {
      deadHosts.add(host);
    }),
  ),
);

const failures = [];
const warnings = [];
const urls = [...external.keys()].filter(
  (url) => !deadHosts.has(new URL(url).host),
);
async function check(url) {
  const request = (method) =>
    fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
      headers: { "user-agent": "Mozilla/5.0 (link check)" },
    });
  try {
    let response = await request("HEAD");
    if (response.status === 405 || response.status === 403)
      response = await request("GET");
    if ([404, 410].includes(response.status))
      failures.push(`${response.status} ${url} (in ${external.get(url)})`);
    else if (response.status >= 400) warnings.push(`${response.status} ${url}`);
  } catch (error) {
    failures.push(
      `${error.cause?.code ?? error.name} ${url} (in ${external.get(url)})`,
    );
  }
}
for (let i = 0; i < urls.length; i += 8)
  await Promise.all(urls.slice(i, i + 8).map(check));

for (const host of deadHosts) {
  const count = [...external.keys()].filter(
    (url) => new URL(url).host === host,
  ).length;
  failures.push(`DNS: ${host} does not resolve (${count} links)`);
}
for (const link of retired) failures.push(`Links to a retired page: ${link}`);

for (const warning of warnings) console.warn(`warn  ${warning}`);
console.log(
  `${external.size} external links on ${hosts.length} hosts, ${failures.length} failures.`,
);
if (failures.length) {
  for (const failure of failures) console.error(`fail  ${failure}`);
  process.exit(1);
}
