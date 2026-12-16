import { readFollowUps } from "./reply-follow-ups";
import { fixture } from "../framework/contract";
import { seed, seeded } from "./conversation-seed.fixture";

export const getQuillsReplyFollowUps = fixture({ seed, valid: () => ({}) });
export const updateQuillsReplyFollowUps = fixture({
  seed: async (env, caller) => {
    const { a } = await seeded("team")(env, caller);
    const { version } = await env.scoped(env.a, readFollowUps, caller);
    return { a, version };
  },
  valid: ({ a, version }) => ({
    body: {
      version,
      defaultName: null,
      presets: [
        {
          name: "Escalate",
          actions: [{ type: "assign_team", teamId: a.teamId }],
        },
      ],
    },
  }),
});
