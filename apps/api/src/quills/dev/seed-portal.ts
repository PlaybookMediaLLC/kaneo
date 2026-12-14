import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq } from "drizzle-orm";
import { config } from "dotenv-mono";
import { getDatabase, getDatabasePool } from "../../database";
import {
  userTable,
  workspaceTable,
  workspaceUserTable,
} from "../../database/schema";
import { withQuillsWorkspace } from "../../database/quills/client";
import { invalidateQuillsWorkspaceInitCache } from "../../database/quills/initialize-workspace";
import { seedDemoLogins } from "./demo-logins";
import {
  KANEO_SEED_MODULE,
  normalizeSeedPortalOptions,
  parseSeedCliArgs,
  PROGRESS_PREFIX,
  SEED_MODULE_LABELS,
  type SeedCounts,
  type SeedModule,
  type SeedPortalOptions,
  type SeedProgressEvent,
} from "./seed-options";
import { seedBasePortalContent } from "./seed-portal-base";
import { seedPortalShowcase } from "./showcase";
import { seedShowcaseKaneo } from "./showcase/kaneo-workspace";

export {
  mergePortalSettingsColumns,
  parseSeedCliArgs,
  PROGRESS_PREFIX,
  resolveSeedModules,
  SEED_MODULES,
  type SeedCounts,
  type SeedModule,
  type SeedPortalOptions,
  type SeedProgressEvent,
} from "./seed-options";

config();

export interface SeedPortalResult {
  workspaceId: string;
  userId: string;
  modules: SeedModule[];
  counts: Partial<Record<SeedModule, SeedCounts>>;
}

export function assertPortalSeedEnvironment(
  nodeEnv = process.env.NODE_ENV,
  databaseUrl = process.env.DATABASE_URL,
) {
  if (nodeEnv === "production")
    throw new Error("Portal seed refuses NODE_ENV=production");
  if (!databaseUrl) throw new Error("Portal seed requires DATABASE_URL");
  const hostname = new URL(databaseUrl).hostname;
  if (hostname !== "localhost" && hostname !== "127.0.0.1")
    throw new Error("Portal seed requires a local PostgreSQL host");
}

const USER_ID = "quills_portal_demo_user";
const WORKSPACE_ID = "quills_portal_demo";
const FIXTURE = "quills-portal-demo-v1";

const isFixture = (metadata: string | null) => {
  try {
    return JSON.parse(metadata ?? "null")?.fixture === FIXTURE;
  } catch {
    return false;
  }
};

async function verifyAndResetWorkspace(reset: boolean) {
  const db = getDatabase();
  let [existingWorkspace] = await db
    .select({ metadata: workspaceTable.metadata })
    .from(workspaceTable)
    .where(eq(workspaceTable.id, WORKSPACE_ID));
  const [existingMembership] = existingWorkspace
    ? await db
        .select({ userId: workspaceUserTable.userId })
        .from(workspaceUserTable)
        .where(
          and(
            eq(workspaceUserTable.workspaceId, WORKSPACE_ID),
            eq(workspaceUserTable.userId, USER_ID),
          ),
        )
    : [];
  if (
    existingWorkspace &&
    (!isFixture(existingWorkspace.metadata) || !existingMembership)
  )
    throw new Error("Portal seed workspace ID is owned by another fixture");
  if (reset && existingWorkspace) {
    await db.delete(workspaceTable).where(eq(workspaceTable.id, WORKSPACE_ID));
    invalidateQuillsWorkspaceInitCache(WORKSPACE_ID);
    existingWorkspace = undefined;
  }
  return existingWorkspace;
}

async function ensureDemoWorkspaceAndOwner(reset: boolean) {
  const db = getDatabase();
  const existingWorkspace = await verifyAndResetWorkspace(reset);
  const [existingUser] = await db
    .select({ email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, USER_ID));
  if (existingUser && existingUser.email !== "portal-demo@example.test")
    throw new Error("Portal seed user ID belongs to another account");
  await db
    .insert(userTable)
    .values({
      id: USER_ID,
      name: "Portal Demo Owner",
      email: "portal-demo@example.test",
      emailVerified: true,
    })
    .onConflictDoNothing();
  await seedDemoLogins(USER_ID);
  await db
    .insert(workspaceTable)
    .values({
      id: WORKSPACE_ID,
      name: "Albus Portal Demo",
      slug: WORKSPACE_ID,
      metadata: JSON.stringify({ fixture: FIXTURE }),
      createdAt: new Date(),
    })
    .onConflictDoNothing();
  const [membership] = await db
    .select({ id: workspaceUserTable.id })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, WORKSPACE_ID),
        eq(workspaceUserTable.userId, USER_ID),
      ),
    );
  if (!membership && !existingWorkspace)
    await db.insert(workspaceUserTable).values({
      workspaceId: WORKSPACE_ID,
      userId: USER_ID,
      role: "owner",
      joinedAt: new Date(),
    });
}

async function runKaneoStage(
  counts: Partial<Record<SeedModule, SeedCounts>>,
  onProgress?: (event: SeedProgressEvent) => void,
) {
  const stage = KANEO_SEED_MODULE;
  const label = SEED_MODULE_LABELS[stage];
  onProgress?.({ event: "stage_start", stage, label });
  const kaneoCounts = await seedShowcaseKaneo(WORKSPACE_ID, USER_ID);
  counts[stage] = kaneoCounts;
  const seededAny = Object.values(kaneoCounts).some((value) => value > 0);
  if (seededAny) {
    onProgress?.({
      event: "stage_done",
      stage,
      label,
      counts: kaneoCounts,
    });
  } else {
    onProgress?.({
      event: "stage_skipped",
      stage,
      label,
      reason: "already_seeded",
    });
  }
}

export async function seedPortal(
  resetOrOptions: boolean | SeedPortalOptions = false,
): Promise<SeedPortalResult> {
  assertPortalSeedEnvironment();
  const { reset, modules, onProgress } =
    normalizeSeedPortalOptions(resetOrOptions);
  await ensureDemoWorkspaceAndOwner(reset);

  const counts: Partial<Record<SeedModule, SeedCounts>> = {};
  await withQuillsWorkspace(
    { workspaceId: WORKSPACE_ID, userId: USER_ID },
    async (quills, actor) => {
      await seedBasePortalContent(quills, actor, WORKSPACE_ID);
      await seedPortalShowcase(quills, actor, { modules, onProgress, counts });
    },
  );

  if (modules.includes(KANEO_SEED_MODULE)) {
    await runKaneoStage(counts, onProgress);
  }

  return { workspaceId: WORKSPACE_ID, userId: USER_ID, modules, counts };
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  try {
    const cli = parseSeedCliArgs(process.argv.slice(2));
    const result = await seedPortal({
      reset: cli.reset,
      modules: cli.modules,
      onProgress: cli.jsonProgress
        ? (event) => {
            process.stdout.write(
              `${PROGRESS_PREFIX}${JSON.stringify(event)}\n`,
            );
          }
        : undefined,
    });
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } finally {
    await getDatabasePool().end();
  }
}
