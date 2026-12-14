import { Command } from "effect/cli";
import { ApiLayer } from "../api-layer.js";
import { runLogout } from "../logout.js";
import { runWhoami } from "../whoami.js";
import { authDoctor } from "./doctor.js";
import { authLogin } from "./login.js";

const authLogout = Command.make("logout", {}, () => runLogout()).pipe(
  Command.withDescription("Sign out and forget the stored token"),
  Command.provide(ApiLayer),
);

const authWhoami = Command.make("whoami", {}, () => runWhoami()).pipe(
  Command.withDescription("Show the account and server you are using"),
  Command.provide(ApiLayer),
);

export const auth = Command.make("auth").pipe(
  Command.withDescription(
    "Authenticate, inspect your session, and run diagnostics",
  ),
  Command.withSubcommands([authLogin, authLogout, authWhoami, authDoctor]),
);
