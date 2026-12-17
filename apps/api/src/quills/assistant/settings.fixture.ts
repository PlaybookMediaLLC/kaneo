import { teams } from "../../database/quills/schema/teams";
import { settings } from "../../database/quills/schema/auth";
import { empty, fixture } from "../framework/contract";

export const getQuillsAssistantSettings = empty;
export const updateQuillsAssistantSettings = fixture({
  // The revision the caller read: each check reads the current one.
  seed: async (env) => {
    const [row] = await env.scoped(env.a, (db) =>
      db.select({ revision: settings.assistantConfigRevision }).from(settings),
    );
    const [foreign] = await env.scoped(env.b, (db) =>
      db
        .insert(teams)
        .values({ name: env.id("team") })
        .returning({ id: teams.id }),
    );
    return { revision: row!.revision, foreignTeam: foreign!.id };
  },
  foreign: ({ foreignTeam }) => ({ agentHandoffTeamId: foreignTeam }),
  valid: ({ revision }) => ({
    body: {
      revision,
      name: "Quinn",
      agentChannels: ["widget"],
      agentSchedule: "always",
      agentMaxTurns: 5,
      agentHandoffTeamId: null,
      copilotQa: true,
      copilotToolRules: [{ tool: "set_conversation_status", mode: "off" }],
    },
  }),
});
