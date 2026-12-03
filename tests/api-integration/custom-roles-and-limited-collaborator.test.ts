import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { countWorkspaceSeats } from "../../apps/api/src/billing/controllers/billable-seats";
import db, { schema } from "../../apps/api/src/database";
import { withQuillsWorkspace } from "../../apps/api/src/database/quills/client";
import { boards } from "../../apps/api/src/database/quills/schema/boards";
import { posts } from "../../apps/api/src/database/quills/schema/posts";
import { postStatuses } from "../../apps/api/src/database/quills/schema/statuses";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

async function addMemberToWorkspace(
  workspaceId: string,
  role: string,
  label: string,
) {
  const id = `user-${randomUUID()}`;
  const [user] = await db
    .insert(schema.userTable)
    .values({
      id,
      email: `${id}@example.com`,
      emailVerified: true,
      name: label,
    })
    .returning();
  await db.insert(schema.workspaceUserTable).values({
    workspaceId,
    userId: user.id,
    role,
    joinedAt: new Date(),
  });
  return user;
}

async function seedTask(
  projectId: string,
  columnId: string,
  title: string,
  number = 1,
) {
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId,
      columnId,
      title,
      number,
      status: "to-do",
      priority: "medium",
    })
    .returning();
  return task;
}

beforeEach(resetTestDatabase);

describe("Custom roles and limited_collaborator seats (#94)", () => {
  it("allows custom roles with task:comment to comment without task:update", async () => {
    const { workspace } = await createWorkspaceMember({ role: "owner" });
    const { project, columns } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const task = await seedTask(project.id, columns.todo.id, "Review spec", 1);

    await db.insert(schema.workspaceRoleTable).values({
      workspaceId: workspace.id,
      role: "commenter",
      permission: JSON.stringify({
        workspace: ["read"],
        project: ["read"],
        task: ["read", "comment"],
      }),
    });
    const commenter = await addMemberToWorkspace(
      workspace.id,
      "commenter",
      "Commenter",
    );

    mockAuthenticatedSession(commenter);
    const req = projectAccessApi();

    const c1 = await req(`/comment/${task.id}`, {
      method: "POST",
      body: { content: "Comment via /comment" },
    });
    expect(c1.status, await c1.clone().text()).toBe(200);

    const c2 = await req("/activity/comment", {
      method: "POST",
      body: {
        taskId: task.id,
        comment: "Comment via /activity/comment",
      },
    });
    expect(c2.status, await c2.clone().text()).toBe(200);

    const editTitle = await req(`/task/title/${task.id}`, {
      method: "PUT",
      body: { title: "Should fail" },
    });
    expect(editTitle.status).toBe(403);
  });

  it("enforces free-seat counting, default-deny, item shares, relation filtering, and revocation", async () => {
    const { user: owner, workspace } = await createWorkspaceMember({
      role: "owner",
    });
    const limited = await addMemberToWorkspace(
      workspace.id,
      "limited_collaborator",
      "External Reviewer",
    );
    const { user: outsider } = await createWorkspaceMember({ role: "member" });

    const seats = await countWorkspaceSeats(workspace.id);
    expect(seats).toEqual({
      billableSeats: 1,
      freeSeats: 1,
      totalMembers: 2,
    });

    const { project, columns } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const sharedTask = await seedTask(
      project.id,
      columns.todo.id,
      "Shared deliverable",
      1,
    );
    const hiddenTask = await seedTask(
      project.id,
      columns.todo.id,
      "Internal roadmap",
      2,
    );
    await db.insert(schema.taskRelationTable).values({
      sourceTaskId: sharedTask.id,
      targetTaskId: hiddenTask.id,
      relationType: "related",
    });

    const req = projectAccessApi();

    // Limited collaborator is denied workspace-wide routes and sees 404 for unshared tasks.
    mockAuthenticatedSession(limited);
    expect((await req(`/project?workspaceId=${workspace.id}`)).status).toBe(
      403,
    );
    expect((await req(`/task/tasks/${project.id}`)).status).toBe(403);
    expect((await req(`/billing/${workspace.id}`)).status).toBe(403);
    expect((await req(`/task/${sharedTask.id}`)).status).toBe(404);
    expect((await req(`/task/${hiddenTask.id}`)).status).toBe(404);

    // Owner cannot share with a user outside the workspace.
    mockAuthenticatedSession(owner);
    const badShare = await req(`/task/${sharedTask.id}/shares`, {
      method: "POST",
      body: { userId: outsider.id },
    });
    expect(badShare.status).toBe(404);

    // Owner shares sharedTask with limited collaborator.
    const shareRes = await req(`/task/${sharedTask.id}/shares`, {
      method: "POST",
      body: { userId: limited.id },
    });
    expect(shareRes.status, await shareRes.clone().text()).toBe(200);

    // Limited collaborator reads shared task, comments, sees empty filtered relations, cannot edit.
    // Unshared task: limited_collaborator must NOT receive notifications for unshared tasks (#94).
    const { canReceiveResourceNotification } =
      await import("../../apps/api/src/notification/resource-access");
    expect(
      await canReceiveResourceNotification(limited.id, hiddenTask.id, "task"),
    ).toBe(false);
    expect(
      await canReceiveResourceNotification(limited.id, sharedTask.id, "task"),
    ).toBe(true);

    mockAuthenticatedSession(limited);
    const listShared = await req(`/shared/tasks/${workspace.id}`);
    expect(listShared.status).toBe(200);
    const sharedRows = (await listShared.json()) as Array<{ taskId: string }>;
    expect(sharedRows.map((r) => r.taskId)).toEqual([sharedTask.id]);

    expect((await req(`/task/${sharedTask.id}`)).status).toBe(200);
    const commentRes = await req(`/comment/${sharedTask.id}`, {
      method: "POST",
      body: { content: "Looks good from external reviewer" },
    });
    expect(commentRes.status, await commentRes.clone().text()).toBe(200);

    const rels = await req(`/task-relation/${sharedTask.id}`);
    expect(rels.status).toBe(200);
    expect(await rels.json()).toEqual([]);

    const editRes = await req(`/task/title/${sharedTask.id}`, {
      method: "PUT",
      body: { title: "Unauthorized edit" },
    });
    expect(editRes.status).toBe(403);

    // Revoke share -> immediate 404.
    mockAuthenticatedSession(owner);
    const revokeRes = await req(`/task/${sharedTask.id}/shares/${limited.id}`, {
      method: "DELETE",
    });
    expect(revokeRes.status).toBe(200);

    mockAuthenticatedSession(limited);
    expect((await req(`/task/${sharedTask.id}`)).status).toBe(404);
  });

  it("scopes limited_collaborator on Quills posts to shared items and internal-only comments", async () => {
    const { user: owner, workspace } = await createWorkspaceMember({
      role: "owner",
    });
    const limited = await addMemberToWorkspace(
      workspace.id,
      "limited_collaborator",
      "Agency Reviewer",
    );

    const postId = await withQuillsWorkspace(
      { userId: owner.id, workspaceId: workspace.id },
      async (qdb, actor) => {
        const [board] = await qdb
          .insert(boards)
          .values({ name: "General", slug: `b-${randomUUID().slice(0, 8)}` })
          .returning({ id: boards.id });
        const [status] = await qdb
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .limit(1);
        const [post] = await qdb
          .insert(posts)
          .values({
            title: "Shared Feedback Post",
            content: "Customer feedback body",
            boardId: board!.id,
            principalId: actor.principalId,
            statusId: status!.id,
          })
          .returning({ id: posts.id });
        return post!.id;
      },
    );

    const req = projectAccessApi();

    // Unshared limited_collaborator is denied workspace list (403) and unshared post (404).
    mockAuthenticatedSession(limited);
    expect((await req(`/quills/${workspace.id}/posts`)).status).toBe(403);
    expect((await req(`/quills/${workspace.id}/posts/${postId}`)).status).toBe(
      404,
    );

    // Owner shares post with limited_collaborator.
    mockAuthenticatedSession(owner);
    const shareRes = await req(
      `/quills/${workspace.id}/shares/post/${postId}`,
      {
        method: "POST",
        body: { userId: limited.id },
      },
    );
    expect(shareRes.status, await shareRes.clone().text()).toBe(200);

    // Limited collaborator sees it in /shared-with-me, reads post, can only post internal comments.
    mockAuthenticatedSession(limited);
    const sharedWithMe = await req(`/quills/${workspace.id}/shared-with-me`);
    expect(sharedWithMe.status, await sharedWithMe.clone().text()).toBe(200);
    const sharedJson = (await sharedWithMe.json()) as {
      posts: Array<{ id: string }>;
    };
    expect(sharedJson.posts.map((p) => p.id)).toEqual([postId]);

    expect((await req(`/quills/${workspace.id}/posts/${postId}`)).status).toBe(
      200,
    );

    const publicComment = await req(
      `/quills/${workspace.id}/posts/${postId}/comments`,
      {
        method: "POST",
        body: { content: "Public leak", isPrivate: false },
      },
    );
    expect(publicComment.status).toBe(403);

    const internalComment = await req(
      `/quills/${workspace.id}/posts/${postId}/comments`,
      {
        method: "POST",
        body: { content: "Internal review note", isPrivate: true },
      },
    );
    expect(internalComment.status, await internalComment.clone().text()).toBe(
      200,
    );
  });
});
