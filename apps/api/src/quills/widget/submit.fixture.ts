import { enableMessenger } from "../support/customer/seed.fixture";
import { fixture } from "../framework/contract";
import { enableWidget, signIdentity } from "./seed.fixture";

export const submitQuillsWidgetItem = fixture({
  seed: async (env) => {
    const secret = await enableWidget(env, env.a);
    await enableMessenger(env, env.a);
    const foreignSecret = await enableWidget(env, env.b);
    const label = env.id("submit");
    const claims = {
      sub: label,
      email: `${label}@example.test`,
      name: label,
      exp: Math.floor(Date.now() / 1000) + 300,
    };
    return { secret, foreignSecret, claims };
  },
  valid: (ids) => ({
    body: {
      ssoToken: signIdentity(ids.claims, ids.secret),
      kind: "conversation",
      title: "Fixture support request",
      content: "Submitting a single-call support thread from contract fixture.",
    },
  }),
  forged: (ids) => [
    {
      body: {
        ssoToken: signIdentity(ids.claims, `${ids.secret}x`),
        kind: "conversation",
        content: "Forged secret",
      },
    },
    {
      body: {
        ssoToken: signIdentity(ids.claims, ids.foreignSecret),
        kind: "conversation",
        content: "Foreign workspace secret",
      },
    },
    {
      body: {
        ssoToken: signIdentity(ids.claims, ids.secret, "none"),
        kind: "conversation",
        content: "Unsigned alg none",
      },
    },
    {
      body: {
        ssoToken: signIdentity(
          { ...ids.claims, exp: Math.floor(Date.now() / 1000) - 1 },
          ids.secret,
        ),
        kind: "conversation",
        content: "Expired token",
      },
    },
  ],
  hidden: (ids) => [ids.secret, ids.foreignSecret],
});
