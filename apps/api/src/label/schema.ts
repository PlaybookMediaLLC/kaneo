import { z } from "../openapi";

const labelColor = z.string().openapi({
  description:
    "Color of the label, stored as given. The web app uses the color names `gray`, `dark-gray`, `purple`, `teal`, `green`, `yellow`, `orange`, `pink`, `red`, `blue`, `sky`, `cyan` and `fuchsia`.",
  example: "purple",
});

const labelName = z.string().openapi({
  description:
    "Display name of the label. Names are unique among a workspace's labels and among the labels on one task.",
  example: "Bug",
});

export const labelParam = z.object({
  id: z.string().openapi({
    description: "ID of the label.",
    example: "xmsumno675r2a71rrcz68pin",
  }),
});

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const createLabelBody = z.object({
  name: labelName,
  color: labelColor,
  workspaceId: z.string().openapi({
    description: "ID of the workspace that owns the label.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  taskId: z.string().min(1).optional().openapi({
    description:
      "ID of a task in the same workspace to put the label on. When omitted, the label is created as a workspace label that is not on any task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const updateLabelBody = z.object({
  name: labelName,
  color: labelColor,
});

export const attachLabelBody = z.object({
  taskId: z.string().openapi({
    description: "ID of the task to attach the label to.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});
