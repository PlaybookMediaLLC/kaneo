import { boards } from "../database/quills/schema/boards";
import { itemShares } from "../database/quills/schema/item-shares";
import { posts } from "../database/quills/schema/posts";
import { postStatuses } from "../database/quills/schema/statuses";
import { fixture, type ContractEnv } from "./framework/contract";

async function seedPost(env: ContractEnv, workspaceId: string) {
  return env.scoped(workspaceId, async (db, actor) => {
    const [board] = await db
      .insert(boards)
      .values({ name: "Shares", slug: env.id("board") })
      .returning({ id: boards.id });
    const [status] = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .limit(1);
    const [post] = await db
      .insert(posts)
      .values({
        title: "Shared Post",
        content: "Body",
        boardId: board!.id,
        principalId: actor.principalId,
        statusId: status!.id,
      })
      .returning({ id: posts.id });
    return { postId: post!.id, actorUserId: actor.userId };
  });
}

async function seed(env: ContractEnv, withShare: boolean) {
  const a = await seedPost(env, env.a);
  const b = await seedPost(env, env.b);
  if (withShare) {
    await env.scoped(env.a, async (db, actor) => {
      await db.insert(itemShares).values({
        postId: a.postId,
        kaneoUserId: actor.userId,
        sharedByPrincipalId: actor.principalId,
      });
    });
  }
  return { a, b };
}
type Ids = Awaited<ReturnType<typeof seed>>;

export const listQuillsItemShares = fixture({
  seed: (env) => seed(env, true),
  valid: ({ a }: Ids) => ({
    params: { entityType: "post", entityId: a.postId },
  }),
  sharedParams: ["entityType"],
  foreign: ({ b }: Ids) => ({ entityId: b.postId }),
});

export const createQuillsItemShare = fixture({
  seed: (env) => seed(env, false),
  valid: ({ a }: Ids) => ({
    params: { entityType: "post", entityId: a.postId },
    body: { userId: a.actorUserId },
  }),
  sharedParams: ["entityType"],
  foreign: ({ b }: Ids) => ({ entityId: b.postId, userId: b.actorUserId }),
});

export const deleteQuillsItemShare = fixture({
  seed: (env) => seed(env, true),
  valid: ({ a }: Ids) => ({
    params: {
      entityType: "post",
      entityId: a.postId,
      userId: a.actorUserId,
    },
  }),
  sharedParams: ["entityType"],
  foreign: ({ b }: Ids) => ({
    entityId: b.postId,
    userId: b.actorUserId,
  }),
});

export const listQuillsSharedWithMe = fixture({
  seed: (env) => seed(env, true),
  valid: () => ({}),
});
