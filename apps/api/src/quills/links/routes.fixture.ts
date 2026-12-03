import { toUuid } from "@kaneo/ids";
import { boards } from "../../database/quills/schema/boards";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import { projectTable, taskTable } from "../../database/schema";
import { fixture, type ContractEnv } from "../framework/contract";

async function seedSide(env: ContractEnv, workspaceId: string) {
  const projectId = env.id("project");
  const taskId = env.id("task");
  await env.db
    .insert(projectTable)
    .values({ id: projectId, workspaceId, name: "LinkProj", slug: projectId });
  await env.db
    .insert(taskTable)
    .values({ id: taskId, projectId, title: "LinkTask", number: 1 });
  return env.scoped(workspaceId, async (db, actor) => {
    const [board] = await db
      .insert(boards)
      .values({ name: "LinkBoard", slug: env.id("board") })
      .returning({ id: boards.id });
    const [status] = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .limit(1);
    const [post] = await db
      .insert(posts)
      .values({
        title: "LinkPost",
        content: "Body",
        boardId: board!.id,
        principalId: actor.principalId,
        statusId: status!.id,
      })
      .returning({ id: posts.id });
    const [link] = await db
      .insert(workItemLinks)
      .values({
        sourceType: "post",
        sourceId: toUuid(post!.id).toLowerCase(),
        targetType: "task",
        targetId: taskId,
        relation: "implements",
        syncMode: "both",
        createdByPrincipalId: actor.principalId,
        actorType: "user",
      })
      .returning({ id: workItemLinks.id });
    return { projectId, taskId, postId: post!.id, linkId: link!.id };
  });
}

async function seedBoth(env: ContractEnv) {
  return { a: await seedSide(env, env.a), b: await seedSide(env, env.b) };
}
type Seed = Awaited<ReturnType<typeof seedBoth>>;

export const listQuillsWorkItemLinks = fixture({
  seed: seedBoth,
  valid: () => ({}),
});

export const createQuillsWorkItemLink = fixture({
  seed: seedBoth,
  valid: ({ a }: Seed) => ({
    body: {
      sourceType: "post",
      sourceId: a.postId,
      targetType: "task",
      targetId: a.taskId,
      relation: "blocks",
      syncMode: "both",
    },
  }),
  foreign: ({ b }: Seed) => ({
    sourceId: b.postId,
    targetId: b.taskId,
  }),
});

export const updateQuillsWorkItemLink = fixture({
  seed: seedBoth,
  valid: ({ a }: Seed) => ({
    params: { linkId: a.linkId },
    body: { syncMode: "pull" },
  }),
  foreign: ({ b }: Seed) => ({ linkId: b.linkId }),
});

export const deleteQuillsWorkItemLink = fixture({
  seed: seedBoth,
  valid: ({ a }: Seed) => ({ params: { linkId: a.linkId } }),
  foreign: ({ b }: Seed) => ({ linkId: b.linkId }),
});
