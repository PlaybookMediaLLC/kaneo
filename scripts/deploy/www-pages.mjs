#!/usr/bin/env node
// Readies the marketing site's Cloudflare Pages project before each deploy: creates the project if
// it is missing, attaches each custom domain, and points any domain without a DNS record at the
// project with a proxied CNAME. Safe to run on every deploy; it never changes an existing record.
// Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, PAGES_PROJECT, PAGES_DOMAINS (space-separated,
// empty for preview branches).

const api = "https://api.cloudflare.com/client/v4";

// Records that already answer web traffic for a name. MX and TXT records (email, verification)
// don't block: Cloudflare flattens a CNAME at the apex alongside them.
const web = new Set(["A", "AAAA", "CNAME"]);

/** The CNAMEs to create: one per domain with no A, AAAA or CNAME record of its exact name. */
export function recordsToCreate(existing, domains, target) {
  const taken = new Set(
    existing
      .filter((record) => web.has(record.type))
      .map((record) => record.name),
  );
  return domains
    .filter((domain) => !taken.has(domain))
    .map((name) => ({
      type: "CNAME",
      name,
      content: target,
      proxied: true,
      ttl: 1,
    }));
}

/** The zone a domain lives in: its last two labels (usealbus.app for www.usealbus.app). */
export function zoneName(domain) {
  return domain.split(".").slice(-2).join(".");
}

async function cloudflare(path, init = {}) {
  const response = await fetch(`${api}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      "content-type": "application/json",
    },
  });
  const body = await response.json();
  return { status: response.status, ok: response.ok && body.success, body };
}

function fail(step, result) {
  const errors = (result.body.errors ?? []).map((error) => error.message);
  throw new Error(`${step} failed (${result.status}): ${errors.join("; ")}`);
}

async function main() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const project = process.env.PAGES_PROJECT;
  const domains = (process.env.PAGES_DOMAINS ?? "")
    .split(/\s+/)
    .filter(Boolean);
  if (!process.env.CLOUDFLARE_API_TOKEN || !account || !project)
    throw new Error(
      "Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and PAGES_PROJECT.",
    );

  const projects = `/accounts/${account}/pages/projects`;
  const found = await cloudflare(`${projects}/${project}`);
  if (found.status === 404) {
    const created = await cloudflare(projects, {
      method: "POST",
      body: JSON.stringify({ name: project, production_branch: "main" }),
    });
    if (!created.ok) fail("Creating the Pages project", created);
    console.log(`Created the Pages project ${project}.`);
  } else if (!found.ok) fail("Reading the Pages project", found);

  for (const domain of domains) {
    const added = await cloudflare(`${projects}/${project}/domains`, {
      method: "POST",
      body: JSON.stringify({ name: domain }),
    });
    const already = (added.body.errors ?? []).some((error) =>
      /already/i.test(error.message),
    );
    if (!added.ok && !already) fail(`Attaching ${domain}`, added);
    console.log(`${domain}: ${already ? "already attached" : "attached"}.`);
  }
  if (domains.length === 0) return;

  const zone = await cloudflare(`/zones?name=${zoneName(domains[0])}`);
  if (!zone.ok || zone.body.result.length === 0) fail("Finding the zone", zone);
  const zoneId = zone.body.result[0].id;
  const records = await cloudflare(`/zones/${zoneId}/dns_records?per_page=500`);
  if (!records.ok) fail("Listing DNS records", records);
  for (const record of recordsToCreate(
    records.body.result,
    domains,
    `${project}.pages.dev`,
  )) {
    const created = await cloudflare(`/zones/${zoneId}/dns_records`, {
      method: "POST",
      body: JSON.stringify(record),
    });
    if (!created.ok)
      fail(`Creating the DNS record for ${record.name}`, created);
    console.log(`${record.name}: CNAME to ${record.content} (proxied).`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
