import { githubAgentIntakeRuns } from "../../database/quills/schema/agent-intake";
import { projectTable, taskTable } from "../../database/schema";
import { fixture, type ContractEnv } from "../framework/contract";

let intakeSeq = 0;

async function seedProject(env: ContractEnv, workspaceId: string) {
  const id = env.id("ai-proj");
  await env.db.insert(projectTable).values({
    id,
    workspaceId,
    name: `Intake Project ${id}`,
    slug: `ai-${++intakeSeq}`,
  });
  return id;
}

async function seedTask(env: ContractEnv, workspaceId: string) {
  const projectId = await seedProject(env, workspaceId);
  const taskId = env.id("ai-task");
  await env.db.insert(taskTable).values({
    id: taskId,
    projectId,
    title: `Intake Task ${taskId}`,
    status: "todo",
    position: 0,
  });
  return taskId;
}

export const getQuillsAgentIntakeConfig = fixture({
  seed: async (env) => ({
    aProject: await seedProject(env, env.a),
    bProject: await seedProject(env, env.b),
  }),
  valid: (s) => ({ params: { projectId: s.aProject } }),
  foreign: (s) => ({ projectId: s.bProject }),
});

export const updateQuillsAgentIntakeConfig = fixture({
  seed: async (env) => ({
    aProject: await seedProject(env, env.a),
    bProject: await seedProject(env, env.b),
  }),
  valid: (s) => ({
    params: { projectId: s.aProject },
    body: {
      enabled: true,
      intakeLabel: "agent-ready",
      intakeAssignee: "octocat",
    },
  }),
  foreign: (s) => ({ projectId: s.bProject }),
});

export const listQuillsTaskAgentIntakeRuns = fixture({
  seed: async (env) => ({
    aTask: await seedTask(env, env.a),
    bTask: await seedTask(env, env.b),
  }),
  valid: (s) => ({ params: { taskId: s.aTask } }),
  foreign: (s) => ({ taskId: s.bTask }),
});

export const triggerQuillsTaskAgentIntake = fixture({
  seed: async (env) => {
    const aTask = await seedTask(env, env.a);
    const bTask = await seedTask(env, env.b);
    const key = `contract-replay-${++intakeSeq}`;
    await env.scoped(env.a, async (db, actor) => {
      await db.insert(githubAgentIntakeRuns).values({
        kaneoTaskId: aTask,
        idempotencyKey: key,
        githubIssueNumber: 42,
        status: "awaiting_runner",
        approvedByPrincipalId: actor.principalId,
      });
    });
    return { aTask, bTask, key };
  },
  valid: (s) => ({
    params: { taskId: s.aTask },
    body: { idempotencyKey: s.key },
  }),
  foreign: (s) => ({ taskId: s.bTask }),
});

export const cancelQuillsTaskAgentIntake = fixture({
  seed: async (env) => {
    const aTask = await seedTask(env, env.a);
    const bTask = await seedTask(env, env.b);
    await env.scoped(env.a, async (db, actor) => {
      await db.insert(githubAgentIntakeRuns).values({
        kaneoTaskId: aTask,
        idempotencyKey: `contract-cancel-${++intakeSeq}`,
        githubIssueNumber: null,
        status: "awaiting_runner",
        approvedByPrincipalId: actor.principalId,
      });
    });
    return { aTask, bTask };
  },
  valid: (s) => ({ params: { taskId: s.aTask } }),
  foreign: (s) => ({ taskId: s.bTask }),
});
