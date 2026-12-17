import { isNull } from "drizzle-orm";
import { columnTable, projectTable } from "../../database/schema";
import { postStatuses } from "../../database/quills/schema/statuses";
import { ticketStatuses } from "../../database/quills/schema/tickets";
import { fixture, type ContractEnv } from "../framework/contract";

async function seedSide(env: ContractEnv, workspaceId: string) {
  const projectId = env.id("project");
  const columnId = env.id("col");
  await env.db
    .insert(projectTable)
    .values({ id: projectId, workspaceId, name: "MapProj", slug: projectId });
  await env.db.insert(columnTable).values({
    id: columnId,
    projectId,
    name: "Done",
    slug: "done",
    position: 0,
    isFinal: true,
  });
  return env.scoped(workspaceId, async (db) => {
    const [postStatus] = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .where(isNull(postStatuses.deletedAt))
      .limit(1);
    const [ticketStatus] = await db
      .select({ id: ticketStatuses.id })
      .from(ticketStatuses)
      .where(isNull(ticketStatuses.deletedAt))
      .limit(1);
    return {
      projectId,
      columnId,
      postStatusId: postStatus!.id,
      ticketStatusId: ticketStatus!.id,
    };
  });
}

async function seedBoth(env: ContractEnv) {
  return { a: await seedSide(env, env.a), b: await seedSide(env, env.b) };
}
type Seed = Awaited<ReturnType<typeof seedBoth>>;

export const getQuillsProjectStatusMap = fixture({
  seed: seedBoth,
  valid: ({ a }: Seed) => ({ params: { projectId: a.projectId } }),
  foreign: ({ b }: Seed) => ({ projectId: b.projectId }),
});

export const putQuillsProjectStatusMap = fixture({
  seed: seedBoth,
  valid: ({ a }: Seed) => ({
    params: { projectId: a.projectId },
    body: {
      mappings: [
        {
          columnId: a.columnId,
          postStatusId: a.postStatusId,
          ticketStatusId: a.ticketStatusId,
          syncDirection: "task_to_quills",
          multiTaskPolicy: "all_final",
          reopenOnRegress: true,
        },
      ],
    },
  }),
  foreign: ({ b }: Seed) => ({ projectId: b.projectId }),
});
