import { describe, expect, it } from "vite-plus/test";
import { normalizeSeedPortalOptions, SEED_MODULES } from "./seed-options";
import {
  assertPortalSeedEnvironment,
  mergePortalSettingsColumns,
  parseSeedCliArgs,
  resolveSeedModules,
} from "./seed-portal";
import { seedShowcaseKaneo } from "./showcase/kaneo-workspace";

describe("portal demo seed", () => {
  it("refuses production", () => {
    expect(() =>
      assertPortalSeedEnvironment(
        "production",
        "postgresql://postgres@localhost/kaneo",
      ),
    ).toThrow("NODE_ENV=production");
  });

  it("refuses a non-local database host", () => {
    expect(() =>
      assertPortalSeedEnvironment(
        "development",
        "postgresql://postgres@db.example.test/kaneo",
      ),
    ).toThrow("local PostgreSQL host");
  });

  it.each(["localhost", "127.0.0.1"])("accepts %s", (host) => {
    expect(() =>
      assertPortalSeedEnvironment(
        "development",
        `postgresql://postgres@${host}/kaneo`,
      ),
    ).not.toThrow();
  });
  it("refuses non-demo workspace or user in seedShowcaseKaneo", async () => {
    await expect(
      seedShowcaseKaneo("other_workspace", "quills_portal_demo_user"),
    ).rejects.toThrow("owned demo workspace");
    await expect(
      seedShowcaseKaneo("quills_portal_demo", "other_user"),
    ).rejects.toThrow("owned demo workspace");
  });
});

describe("seed module resolution", () => {
  it("defaults to all 6 modules when omitted", () => {
    expect(resolveSeedModules()).toEqual([...SEED_MODULES]);
    expect(resolveSeedModules()).toEqual([
      "portal",
      "team",
      "kaneo",
      "ai-studio",
      "support-ops",
      "track-c",
    ]);
  });

  it("auto-resolves prerequisites in canonical order", () => {
    expect(resolveSeedModules(["portal"])).toEqual(["portal"]);
    expect(resolveSeedModules(["team"])).toEqual(["portal", "team"]);
    expect(resolveSeedModules(["kaneo"])).toEqual(["portal", "kaneo"]);
    expect(resolveSeedModules(["ai-studio"])).toEqual([
      "portal",
      "team",
      "ai-studio",
    ]);
    expect(resolveSeedModules(["support-ops"])).toEqual([
      "portal",
      "team",
      "support-ops",
    ]);
    expect(resolveSeedModules(["track-c"])).toEqual([
      "portal",
      "team",
      "track-c",
    ]);
    expect(resolveSeedModules(["track-c", "kaneo", "track-c"])).toEqual([
      "portal",
      "team",
      "kaneo",
      "track-c",
    ]);
    expect(resolveSeedModules(" ai-studio , track-c ")).toEqual([
      "portal",
      "team",
      "ai-studio",
      "track-c",
    ]);
  });

  it("rejects empty and unknown module names", () => {
    expect(() => resolveSeedModules([])).toThrow(
      /At least one seed module is required/,
    );
    expect(() => resolveSeedModules(" , ")).toThrow(
      /At least one seed module is required/,
    );
    expect(() => resolveSeedModules("portal,bogus")).toThrow(
      /Unknown seed module\(s\): bogus/,
    );
  });
});

describe("seed CLI option parsing", () => {
  it("parses default flags and backward-compatible boolean options", () => {
    expect(parseSeedCliArgs([])).toEqual({
      reset: false,
      jsonProgress: false,
    });
    expect(normalizeSeedPortalOptions()).toEqual({
      reset: false,
      modules: [...SEED_MODULES],
    });
    expect(normalizeSeedPortalOptions(true)).toEqual({
      reset: true,
      modules: [...SEED_MODULES],
    });
  });

  it("parses --reset, --json-progress, and --modules forms", () => {
    expect(
      parseSeedCliArgs([
        "--",
        "--reset",
        "--json-progress",
        "--modules=ai-studio,track-c",
      ]),
    ).toEqual({
      reset: true,
      jsonProgress: true,
      modules: ["portal", "team", "ai-studio", "track-c"],
    });

    expect(parseSeedCliArgs(["--modules", "support-ops"])).toEqual({
      reset: false,
      jsonProgress: false,
      modules: ["portal", "team", "support-ops"],
    });
  });

  it("preserves options object with onProgress callback", () => {
    const onProgress = () => {};
    expect(
      normalizeSeedPortalOptions({
        reset: true,
        modules: ["ai-studio"],
        onProgress,
      }),
    ).toEqual({
      reset: true,
      modules: ["portal", "team", "ai-studio"],
      onProgress,
    });
  });

  it("rejects invalid flags and missing or unknown --modules values", () => {
    expect(() => parseSeedCliArgs(["--unknown"])).toThrow(
      /Unknown seed option: --unknown/,
    );
    expect(() => parseSeedCliArgs(["--modules"])).toThrow(
      /--modules requires a comma-separated list/,
    );
    expect(() => parseSeedCliArgs(["--modules", "--reset"])).toThrow(
      /--modules requires a comma-separated list/,
    );
    expect(() => parseSeedCliArgs(["--modules="])).toThrow(
      /At least one seed module is required/,
    );
    expect(() => parseSeedCliArgs(["--modules=nope"])).toThrow(
      /Unknown seed module\(s\): nope/,
    );
  });
});

describe("portal settings JSON merging", () => {
  it("initializes defaults and preserves support-ops keys on reseed", () => {
    const fresh = mergePortalSettingsColumns(undefined);
    expect(JSON.parse(fresh.metadata)).toEqual({
      statusSettings: { enabled: true, audience: "public" },
    });
    expect(JSON.parse(fresh.helpCenterConfig)).toEqual({
      locales: { default: "en", additional: [], chrome: {} },
      seo: { indexable: true, sitemapEnabled: true },
    });

    const reseeded = mergePortalSettingsColumns({
      metadata: JSON.stringify({
        statusSettings: { enabled: true, audience: "public" },
        defaultSlaPolicy: { policyId: "sla_123" },
        officeHours: { enabled: true },
      }),
      helpCenterConfig: JSON.stringify({
        homepageTitle: "How can we help?",
        locales: {
          default: "en",
          additional: ["fr", "es", "de"],
          chrome: { fr: {} },
        },
        autoTranslate: { enabled: true, protectedTerms: ["Albus"] },
        seo: {
          indexable: true,
          sitemapEnabled: true,
          structuredDataEnabled: true,
        },
      }),
    });
    expect(JSON.parse(reseeded.metadata)).toEqual({
      statusSettings: { enabled: true, audience: "public" },
      defaultSlaPolicy: { policyId: "sla_123" },
      officeHours: { enabled: true },
    });
    expect(JSON.parse(reseeded.helpCenterConfig)).toEqual({
      homepageTitle: "How can we help?",
      locales: {
        default: "en",
        additional: ["fr", "es", "de"],
        chrome: { fr: {} },
      },
      autoTranslate: { enabled: true, protectedTerms: ["Albus"] },
      seo: {
        indexable: true,
        sitemapEnabled: true,
        structuredDataEnabled: true,
      },
    });
  });
});
