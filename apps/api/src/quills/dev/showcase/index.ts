import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { principal, settings } from "../../../database/quills/schema/auth";
import { kvStore } from "../../../database/quills/schema/kv";
import { recordQuillsChange } from "../../events";
import {
  resolveSeedModules,
  SEED_MODULE_LABELS,
  type SeedCounts,
  type SeedModule,
  type SeedProgressEvent,
} from "../seed-options";
import { seedShowcaseAiStudio } from "./ai-studio";
import { seedShowcaseEngagement } from "./engagement";
import { seedShowcaseFeedback } from "./feedback";
import { seedShowcaseHelp } from "./help";
import { seedShowcaseSegments } from "./segments";
import { seedShowcaseSupport } from "./support";
import { seedShowcaseSupportOps } from "./support-ops";
import { seedShowcaseTrackC } from "./track-c-ops";
import { seedShowcaseTriage } from "./triage";
import { seedShowcaseUpdates } from "./updates";

type QuillsSeedModule = Exclude<SeedModule, "kaneo">;
type CustomerId = typeof principal.$inferSelect.id;

interface ShowcaseStage {
  module: QuillsSeedModule;
  key: string;
  seed: (
    db: Database,
    actor: QuillsActor,
    getCustomers: () => Promise<CustomerId[]>,
  ) => Promise<SeedCounts>;
}

export interface SeedPortalShowcaseOptions {
  modules?: readonly SeedModule[];
  onProgress?: (event: SeedProgressEvent) => void;
  counts?: Partial<Record<SeedModule, SeedCounts>>;
}

async function loadShowcaseCustomers(db: Database): Promise<CustomerId[]> {
  const customers = (
    await db
      .select({ id: principal.id })
      .from(principal)
      .where(
        and(
          isNotNull(principal.userId),
          isNull(principal.testOwnerPrincipalId),
          eq(principal.type, "user"),
        ),
      )
      .orderBy(principal.displayName, principal.id)
  ).map((row) => row.id);
  if (customers.length < 60)
    throw new Error("Team showcase requires the portal showcase customers");
  return customers;
}

/** The teammate app's data. It reads the customers that the portal stage created. */
async function seedShowcaseTeam(
  db: Database,
  actor: QuillsActor,
  customers: CustomerId[],
): Promise<SeedCounts> {
  const support = await seedShowcaseSupport(db, actor, customers);
  const segments = await seedShowcaseSegments(db, customers);
  return {
    ...support.counts,
    ...(await seedShowcaseTriage(db, actor, support.requests)),
    ...segments.counts,
    ...(await seedShowcaseEngagement(db, actor, customers, segments.beta)),
  };
}

// Ordered so later stages see earlier data (settings, customers, conversations, assistantConfig).
// Each stage has its own receipt, so a workspace seeded before a stage existed gets only that stage.
const stages: ShowcaseStage[] = [
  {
    module: "portal",
    key: "dev:portal-showcase:v1",
    seed: async (db, actor) => ({
      ...(await seedShowcaseFeedback(db, actor)),
      ...(await seedShowcaseHelp(db, actor)),
      ...(await seedShowcaseUpdates(db, actor)),
    }),
  },
  {
    module: "team",
    key: "dev:team-showcase:v1",
    seed: async (db, actor, getCustomers) =>
      seedShowcaseTeam(db, actor, await getCustomers()),
  },
  {
    module: "ai-studio",
    key: "dev:ai-studio-showcase:v1",
    seed: (db, actor) => seedShowcaseAiStudio(db, actor),
  },
  {
    module: "support-ops",
    key: "dev:support-ops-showcase:v1",
    seed: async (db, actor, getCustomers) =>
      seedShowcaseSupportOps(db, actor, await getCustomers()),
  },
  {
    module: "track-c",
    key: "dev:track-c-showcase:v1",
    seed: async (db, actor, getCustomers) =>
      seedShowcaseTrackC(db, actor, await getCustomers()),
  },
];

function extractReceiptCounts(value: unknown): SeedCounts | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const entries = Object.entries(value).filter(
    ([, item]) => typeof item === "number" || typeof item === "string",
  );
  return Object.fromEntries(entries) as SeedCounts;
}

async function runShowcaseStage(
  db: Database,
  actor: QuillsActor,
  stage: ShowcaseStage,
  ctx: {
    getCustomers: () => Promise<CustomerId[]>;
    onProgress?: (event: SeedProgressEvent) => void;
    counts?: Partial<Record<SeedModule, SeedCounts>>;
  },
) {
  const label = SEED_MODULE_LABELS[stage.module];
  const [seeded] = await db
    .select({ value: kvStore.value })
    .from(kvStore)
    .where(eq(kvStore.key, stage.key));
  if (seeded) {
    const existingCounts = extractReceiptCounts(seeded.value);
    if (ctx.counts && existingCounts) ctx.counts[stage.module] = existingCounts;
    ctx.onProgress?.({
      event: "stage_skipped",
      stage: stage.module,
      label,
      reason: "already_seeded",
    });
    return;
  }

  ctx.onProgress?.({ event: "stage_start", stage: stage.module, label });
  const stageCounts = await stage.seed(db, actor, ctx.getCustomers);
  await recordQuillsChange(db, actor, {
    type: "workspace.imported",
    entityType: "workspace",
    entityId: actor.workspaceId,
    payload: {
      source: stage.key,
      ...Object.fromEntries(
        Object.entries(stageCounts).map(([name, value]) => [
          name,
          String(value),
        ]),
      ),
    },
  });
  await db.insert(kvStore).values({
    workspaceKey: actor.workspaceId,
    key: stage.key,
    value: stageCounts,
    expiresAt: new Date("2100-01-01"),
  });
  if (ctx.counts) ctx.counts[stage.module] = stageCounts;
  ctx.onProgress?.({
    event: "stage_done",
    stage: stage.module,
    label,
    counts: stageCounts,
  });
}

// Called only inside seedPortal's local, fixture-owned workspace transaction.
export async function seedPortalShowcase(
  db: Database,
  actor: QuillsActor,
  options?: SeedPortalShowcaseOptions,
): Promise<void> {
  if (
    actor.workspaceId !== "quills_portal_demo" ||
    actor.userId !== "quills_portal_demo_user"
  )
    throw new Error("Portal showcase requires the owned demo workspace");
  // Serialize repeated seed commands; the receipt commits atomically with the dataset.
  await db.select({ id: settings.id }).from(settings).for("update");
  const selected = new Set(resolveSeedModules(options?.modules));
  let cachedCustomers: CustomerId[] | null = null;
  const getCustomers = async () => {
    if (!cachedCustomers) cachedCustomers = await loadShowcaseCustomers(db);
    return cachedCustomers;
  };
  for (const stage of stages) {
    if (!selected.has(stage.module)) continue;
    await runShowcaseStage(db, actor, stage, {
      getCustomers,
      onProgress: options?.onProgress,
      counts: options?.counts,
    });
  }
}
