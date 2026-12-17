import { resolveTeam } from "../support/conversation-ops";
import type { Database } from "../framework/define-route";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";

export const channels = z
  .array(z.literal("widget"))
  .max(1)
  .openapi({
    description:
      "Channels enabled for the customer agent. An empty list pauses widget replies. Explicit channel modes and release restrictions still apply.",
    example: ["widget"],
  });
export const schedule = z.enum(["always", "outside_office_hours"]).openapi({
  description:
    "When the agent can answer widget visitors, using the workspace office hours and timezone.",
  example: "always",
});
export const maxTurns = z.number().int().min(1).max(50).openapi({
  description:
    "Maximum AI answers in a conversation before routing the next question to the team.",
  example: 5,
});
export const handoffTeamId = flexibleToTypeIdSchema("team").nullable().openapi({
  description:
    "Live team to receive escalations. Null keeps the routed team or uses the default team.",
  example: null,
});

export async function widgetPatch(
  db: Database,
  body: {
    agentEnabled?: boolean;
    agentChannels?: z.output<typeof channels>;
    agentSchedule?: z.output<typeof schedule>;
    agentMaxTurns?: number;
    agentHandoffTeamId?: z.output<typeof handoffTeamId>;
  },
) {
  if (body.agentHandoffTeamId) await resolveTeam(db, body.agentHandoffTeamId);
  return {
    ...(body.agentEnabled !== undefined && {
      enabled: body.agentEnabled,
    }),
    ...(body.agentChannels && { enabledChannels: body.agentChannels }),
    ...(body.agentSchedule && { schedule: body.agentSchedule }),
    ...(body.agentMaxTurns !== undefined && {
      maxTurns: body.agentMaxTurns,
    }),
    ...(body.agentHandoffTeamId !== undefined && {
      handoffTeamId: body.agentHandoffTeamId,
    }),
  };
}
