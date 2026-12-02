import { responseTimestamp, z } from "../openapi";

export const labelSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the label.",
      example: "xmsumno675r2a71rrcz68pin",
    }),
    name: z.string().openapi({
      description: "Display name of the label.",
      example: "Bug",
    }),
    color: z.string().openapi({
      description:
        "Color of the label as stored, usually a color name used by the web app.",
      example: "purple",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the label was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the label was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
    deletionStartedAt: responseTimestamp.nullable().optional().openapi({
      description:
        "Time a batched deletion of this label started, in UTC. Null or absent when no deletion is in progress. While it is set, the label cannot be changed or attached to a task.",
    }),
    taskId: z.string().nullable().openapi({
      description:
        "ID of the task this label is on. Null for a workspace label, which is not on any task and is the template that task copies are made from.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    workspaceId: z.string().nullable().openapi({
      description: "ID of the workspace that owns the label.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
  })
  .openapi("Label", {
    description:
      "A label. A workspace label has no task. Attaching a label to a task creates a task copy with the same name and color.",
  });

export const labelListSchema = z.array(labelSchema);

export const pendingLabelDeletionSchema = labelSchema
  .extend({
    pendingDeletion: z.literal(true).openapi({
      description:
        "Always `true`. More batches remain, so repeat the same DELETE request.",
    }),
  })
  .openapi("PendingLabelDeletion", {
    description:
      "A label whose deletion has started but has more task copies left to remove.",
  });
