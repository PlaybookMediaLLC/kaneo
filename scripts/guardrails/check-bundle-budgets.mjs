#!/usr/bin/env node
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function gzipSizeBytes(filePath) {
  const raw = readFileSync(filePath);
  return {
    rawBytes: raw.byteLength,
    gzipBytes: gzipSync(raw, { level: 9 }).byteLength,
  };
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function sumRequiredAssets(webDistDir, relativePaths, kind) {
  if (relativePaths.length === 0) {
    throw new Error(
      `No ${kind} assets referenced in ${join(webDistDir, "index.html")}; refusing false-green 0 B bundle measurement.`,
    );
  }
  let total = 0;
  for (const rel of relativePaths) {
    const full = join(webDistDir, rel);
    if (!existsSync(full)) {
      throw new Error(`Referenced ${kind} asset missing on disk: ${full}`);
    }
    total += gzipSizeBytes(full).gzipBytes;
  }
  return total;
}

export function measureWebDist(webDistDir) {
  const indexHtmlPath = join(webDistDir, "index.html");
  const assetsDir = join(webDistDir, "assets");
  if (!existsSync(indexHtmlPath) || !existsSync(assetsDir)) {
    throw new Error(
      `Web build output missing at ${webDistDir}. Run "pnpm --filter @kaneo/web build" first.`,
    );
  }

  const indexHtml = readFileSync(indexHtmlPath, "utf8");
  const entryScripts = [
    ...indexHtml.matchAll(/<script[^>]+src="\.?\/?(assets\/[^"]+\.js)"/g),
  ].map((match) => match[1]);
  const entryStyles = [
    ...indexHtml.matchAll(/<link[^>]+href="\.?\/?(assets\/[^"]+\.css)"/g),
  ].map((match) => match[1]);

  const entryJsGzipBytes = sumRequiredAssets(
    webDistDir,
    entryScripts,
    "entry JS",
  );
  const initialCssGzipBytes = sumRequiredAssets(
    webDistDir,
    entryStyles,
    "initial CSS",
  );

  const assetFiles = readdirSync(assetsDir);
  let largestChunkGzipBytes = 0;
  let largestChunkName = "";
  let totalJsGzipBytes = 0;

  for (const file of assetFiles) {
    if (!file.endsWith(".js")) continue;
    const { gzipBytes } = gzipSizeBytes(join(assetsDir, file));
    totalJsGzipBytes += gzipBytes;
    if (gzipBytes > largestChunkGzipBytes) {
      largestChunkGzipBytes = gzipBytes;
      largestChunkName = file;
    }
  }

  if (totalJsGzipBytes === 0) {
    throw new Error(`No JS bundles found under ${assetsDir}`);
  }

  return {
    entryScripts,
    entryStyles,
    entryJsGzipBytes,
    initialCssGzipBytes,
    largestChunkGzipBytes,
    largestChunkName,
    totalJsGzipBytes,
  };
}

export function evaluateBundleBudgets(metrics, budgets) {
  const failures = [];
  const checks = [
    [
      "web.entryJsGzipBytes",
      metrics.web.entryJsGzipBytes,
      budgets.web.maxEntryJsGzipBytes,
      `Entry JS (${metrics.web.entryScripts.join(", ")})`,
    ],
    [
      "web.initialCssGzipBytes",
      metrics.web.initialCssGzipBytes,
      budgets.web.maxInitialCssGzipBytes,
      `Initial CSS (${metrics.web.entryStyles.join(", ")})`,
    ],
    [
      "web.largestChunkGzipBytes",
      metrics.web.largestChunkGzipBytes,
      budgets.web.maxLargestChunkGzipBytes,
      `Largest JS chunk (${metrics.web.largestChunkName})`,
    ],
    [
      "web.totalJsGzipBytes",
      metrics.web.totalJsGzipBytes,
      budgets.web.maxTotalJsGzipBytes,
      "Total web JS bundle",
    ],
    [
      "widget.browserJsGzipBytes",
      metrics.widget.browserJsGzipBytes,
      budgets.widget.maxBrowserJsGzipBytes,
      "Quills widget browser.js facade",
    ],
  ];

  for (const [id, actual, limit, label] of checks) {
    if (actual > limit) {
      failures.push(
        `${label} exceeded budget: ${formatKb(actual)} (${actual} B) > ${formatKb(limit)} (${limit} B) [${id}]`,
      );
    }
  }
  return { ok: failures.length === 0, failures, checks };
}

export function runBundleBudgetCheck(rootDir = ROOT) {
  const budgetsPath = join(rootDir, "scripts/guardrails/budgets.json");
  const { bundle: budgets } = JSON.parse(readFileSync(budgetsPath, "utf8"));
  const web = measureWebDist(join(rootDir, "apps/web/dist"));

  const widgetPath = join(rootDir, "packages/widget/dist/browser.js");
  if (!existsSync(widgetPath)) {
    throw new Error(
      `Widget build output missing at ${widgetPath}. Run "pnpm --filter @quills/widget build" first.`,
    );
  }
  const widget = {
    browserJsGzipBytes: gzipSizeBytes(widgetPath).gzipBytes,
  };

  const result = evaluateBundleBudgets({ web, widget }, budgets);
  const reportDir = join(rootDir, ".cache/guardrails");
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(
    join(reportDir, "bundle-budgets.json"),
    `${JSON.stringify({ timestamp: new Date().toISOString(), web, widget, ok: result.ok, failures: result.failures }, null, 2)}\n`,
    "utf8",
  );
  return { ...result, web, widget };
}

function main() {
  const result = runBundleBudgetCheck(ROOT);
  for (const [, actual, limit, label] of result.checks) {
    const status = actual <= limit ? "✓" : "✗";
    console.log(
      `${status} ${label}: ${formatKb(actual)} / ${formatKb(limit)} gzipped`,
    );
  }
  if (!result.ok) {
    for (const failure of result.failures) {
      console.error(`FAIL: ${failure}`);
    }
    process.exit(1);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
