import { z } from "zod";

/** Explicit source-to-target ID mapping supplied with a workspace archive import. */
export const mappingSchema = z
  .object({
    actors: z.record(z.string(), z.string().min(1)).default({}),
    projects: z.record(z.string(), z.string().min(1)).default({}),
    tasks: z.record(z.string(), z.string().min(1)).default({}),
    teams: z.record(z.string(), z.string().min(1)).default({}),
    storage: z.record(z.string(), z.string().min(1)).default({}),
  })
  .strict();

export function requiredMapping(
  mapping: Record<string, string>,
  key: string,
  kind: string,
) {
  const target = Object.hasOwn(mapping, key) ? mapping[key] : undefined;
  if (!target) throw new Error(`Explicit ${kind} mapping required for ${key}`);
  return target;
}

/** Maps verified_releases.task_ids through the explicit task mapping, without duplicates. */
export function remapReleaseTaskIds(
  taskIds: unknown,
  tasks: Record<string, string>,
) {
  if (!Array.isArray(taskIds) || !taskIds.every((id) => typeof id === "string"))
    throw new Error("verified_releases.task_ids must be an array of strings");
  return [...new Set(taskIds.map((id) => requiredMapping(tasks, id, "task")))];
}
