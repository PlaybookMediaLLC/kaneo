import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { parseJson } from "./area";
import { resolveFlags } from "./labs";
import { readSetupReadiness, setupReadinessSchema } from "./setup-readiness";

// Lean workspace presets and solo-founder setup state (#307).
// Turning modules off hides their UI/routes without ever deleting workspace data.

export const WORKSPACE_PRESETS = ["solo_founder", "full"] as const;
export type WorkspacePreset = (typeof WORKSPACE_PRESETS)[number];

export const PRESET_MODULES: Record<
  WorkspacePreset,
  Record<
    | "roadmap"
    | "changelog"
    | "helpCenter"
    | "supportInbox"
    | "supportTickets"
    | "statusPage"
    | "surveys"
    | "ai",
    boolean
  >
> = {
  solo_founder: {
    roadmap: true,
    changelog: true,
    helpCenter: true,
    supportInbox: true,
    supportTickets: false,
    statusPage: false,
    surveys: false,
    ai: false,
  },
  full: {
    roadmap: true,
    changelog: true,
    helpCenter: true,
    supportInbox: true,
    supportTickets: true,
    statusPage: true,
    surveys: true,
    ai: true,
  },
};

const presetDoc =
  "solo_founder: feedback, roadmap, changelog, help center and support inbox on; tickets, status page, surveys and AI off. full: every module on.";
const setupStateSchema = z.object({
  preset: z
    .enum(WORKSPACE_PRESETS)
    .nullable()
    .openapi({
      description: `The last preset applied to the workspace. ${presetDoc} Null when none was applied.`,
      example: "solo_founder",
    }),
  completedSteps: z
    .array(z.string().trim().min(1).max(64))
    .max(30)
    .openapi({
      description:
        "The IDs of the onboarding checklist steps marked done, chosen by the client",
      example: ["connect-widget", "invite-team"],
    }),
  dismissed: z.boolean().openapi({
    description: "Whether the onboarding checklist was dismissed",
    example: false,
  }),
});

function readSetupState(stored: Record<string, unknown>): {
  preset: WorkspacePreset | null;
  completedSteps: string[];
  dismissed: boolean;
} {
  const preset: WorkspacePreset | null =
    stored.preset === "solo_founder" || stored.preset === "full"
      ? stored.preset
      : null;
  const raw =
    stored.setupState && typeof stored.setupState === "object"
      ? (stored.setupState as Record<string, unknown>)
      : {};
  const completedSteps = Array.isArray(raw.completedSteps)
    ? raw.completedSteps.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];
  const dismissed = raw.dismissed === true;
  return { preset, completedSteps, dismissed };
}

const modulesSchema = z
  .object({
    feedback: z.boolean().openapi({
      description: "Whether feedback boards are on. Always true.",
      example: true,
    }),
    roadmap: z
      .boolean()
      .openapi({ description: "Whether the roadmap is on", example: true }),
    changelog: z
      .boolean()
      .openapi({ description: "Whether the changelog is on", example: true }),
    helpCenter: z
      .boolean()
      .openapi({ description: "Whether the help center is on", example: true }),
    supportInbox: z.boolean().openapi({
      description: "Whether the support inbox (conversations) is on",
      example: true,
    }),
    supportTickets: z.boolean().openapi({
      description: "Whether support tickets are on",
      example: true,
    }),
    statusPage: z.boolean().openapi({
      description: "Whether the status page is on",
      example: true,
    }),
    surveys: z
      .boolean()
      .openapi({ description: "Whether surveys are on", example: false }),
    ai: z
      .boolean()
      .openapi({ description: "Whether AI features are on", example: false }),
  })
  .openapi({ description: "The product modules and whether each is on" });

const applyPreset = defineQuillsRoute({
  method: "post",
  path: "/settings/preset",
  operationId: "applyQuillsWorkspacePreset",
  summary: "Apply a workspace module preset",
  description:
    "Sets every module switch to the preset's values and records the preset. Turning a module off hides it; no workspace data is deleted. Requires the `manage_settings` permission. Records a `settings.preset_applied` event.",
  action: "manage_settings",
  body: z.object({
    preset: z
      .enum(WORKSPACE_PRESETS)
      .openapi({ description: presetDoc, example: "solo_founder" }),
  }),
  response: z.object({
    preset: z
      .enum(WORKSPACE_PRESETS)
      .openapi({ description: "The applied preset", example: "solo_founder" }),
    modules: modulesSchema,
  }),
  responseDescription: "Applied preset and resolved module flags",
  event: ({ body }) => ({
    type: "settings.preset_applied",
    entityType: "settings",
    entityId: "preset",
    payload: { preset: body.preset },
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({ id: settings.id, featureFlags: settings.featureFlags })
      .from(settings)
      .limit(1)
      .for("update");
    if (!row)
      throw new HTTPException(404, { message: "Workspace settings not found" });
    const stored = parseJson(row.featureFlags ?? null);
    const next = {
      ...stored,
      ...PRESET_MODULES[body.preset],
      preset: body.preset,
    };
    await db
      .update(settings)
      .set({ featureFlags: JSON.stringify(next) })
      .where(eq(settings.id, row.id));
    return {
      preset: body.preset,
      modules: resolveFlags(next),
    };
  },
});

const getSetupState = defineQuillsRoute({
  method: "get",
  path: "/settings/setup-state",
  operationId: "getQuillsSetupState",
  summary:
    "Get the onboarding checklist state, readiness flags and active preset",
  description:
    "Returns the onboarding checklist progress, the last applied preset, the module switches, and live derived support-desk readiness booleans. Requires the `read` permission.",
  action: "read",
  response: setupStateSchema.extend({
    modules: modulesSchema,
    readiness: setupReadinessSchema,
  }),
  responseDescription:
    "Workspace setup state, active module flags, and derived support-desk readiness",
  handler: async ({ db }) => {
    const [row] = await db
      .select({
        featureFlags: settings.featureFlags,
        widgetInstalledFirstSeenAt: settings.widgetInstalledFirstSeenAt,
      })
      .from(settings)
      .limit(1);
    const stored = parseJson(row?.featureFlags ?? null);
    const readiness = await readSetupReadiness(
      db,
      row?.widgetInstalledFirstSeenAt ?? null,
    );
    return {
      ...readSetupState(stored),
      modules: resolveFlags(stored),
      readiness,
    };
  },
});

const updateSetupState = defineQuillsRoute({
  method: "patch",
  path: "/settings/setup-state",
  operationId: "updateQuillsSetupState",
  summary: "Update the onboarding checklist progress or dismiss it",
  description:
    "Changes the fields that the body sends; send at least one. completedSteps replaces the stored list, without duplicates. Requires the `manage_settings` permission. Records a `settings.setup_state_updated` event.",
  action: "manage_settings",
  body: z
    .object({
      completedSteps: z
        .array(z.string().trim().min(1).max(64))
        .max(30)
        .optional()
        .openapi({
          description:
            "Every checklist step marked done, replacing the stored list. Duplicates are dropped.",
          example: ["connect-widget", "invite-team"],
        }),
      dismissed: z.boolean().optional().openapi({
        description: "Whether the onboarding checklist is dismissed",
        example: true,
      }),
    })
    .refine(
      (b) => Object.values(b).some((v) => v !== undefined),
      "Change at least one field",
    ),
  response: setupStateSchema,
  responseDescription: "Updated setup state",
  event: () => ({
    type: "settings.setup_state_updated",
    entityType: "settings",
    entityId: "setup_state",
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({ id: settings.id, featureFlags: settings.featureFlags })
      .from(settings)
      .limit(1)
      .for("update");
    if (!row)
      throw new HTTPException(404, { message: "Workspace settings not found" });
    const stored = parseJson(row.featureFlags ?? null);
    const current = readSetupState(stored);
    const nextSetup = {
      completedSteps:
        body.completedSteps !== undefined
          ? [...new Set(body.completedSteps)]
          : current.completedSteps,
      dismissed:
        body.dismissed !== undefined ? body.dismissed : current.dismissed,
    };
    const nextStored = {
      ...stored,
      setupState: nextSetup,
    };
    await db
      .update(settings)
      .set({
        featureFlags: JSON.stringify(nextStored),
      })
      .where(eq(settings.id, row.id));
    return {
      preset: current.preset,
      ...nextSetup,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...applyPreset)
  .openapi(...getSetupState)
  .openapi(...updateSetupState);
