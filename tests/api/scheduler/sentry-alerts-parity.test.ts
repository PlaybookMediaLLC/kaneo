import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("Sentry cron alert parity with scheduler/index.ts", () => {
  it("monitors every cron job registered via withCheckIn in sentry/alerts.json", () => {
    const schedulerSrc = readFileSync(
      resolve(ROOT, "apps/api/src/scheduler/index.ts"),
      "utf8",
    );
    const schedulerSlugs = [
      ...schedulerSrc.matchAll(/withCheckIn\(\s*"([^"]+)"/g),
    ]
      .map((m) => m[1]!)
      .sort();
    expect(schedulerSlugs.length).toBeGreaterThanOrEqual(12);

    const alerts = JSON.parse(
      readFileSync(resolve(ROOT, "sentry/alerts.json"), "utf8"),
    ) as {
      alerts: Array<{ name: string; detector_slugs?: string[] }>;
    };
    const cronRule = alerts.alerts.find((r) =>
      r.name.includes("Cron: missed check-in"),
    );
    expect(cronRule).toBeDefined();
    const monitoredSlugs = [...(cronRule?.detector_slugs ?? [])].sort();

    expect(monitoredSlugs).toEqual(schedulerSlugs);
  });

  it("enables overlap protection ({ protect: true }) on every Cron job", () => {
    const schedulerSrc = readFileSync(
      resolve(ROOT, "apps/api/src/scheduler/index.ts"),
      "utf8",
    );
    const cronMatches = [
      ...schedulerSrc.matchAll(/new Cron\(([\s\S]*?)\)\s*,\s*\);/g),
    ];
    expect(cronMatches.length).toBeGreaterThanOrEqual(12);
    for (const match of cronMatches) {
      expect(match[1]).toContain("protect: true");
    }
  });
});
