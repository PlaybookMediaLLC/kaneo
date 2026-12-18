import { Effect, Option, Redacted } from "effect";
import { Command, Flag } from "effect/cli";
import { getCurrentUser, listWorkspaces } from "../../api/endpoints.js";
import type { CurrentUser } from "../../api/schemas.js";
import { TokenFlag } from "../../cli/global-flags.js";
import { ConfigStore } from "../../config/config-store.js";
import { withProfile } from "../../config/format.js";
import { InvalidArgument } from "../../errors/errors.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import type { Ui } from "../../render/ui.js";
import { type Credentials, Session } from "../../services/session.js";
import { ApiLayer } from "../api-layer.js";
import { runLogin } from "../login.js";

export type TokenAuthResult = {
  readonly authenticated: true;
  readonly method: "token";
  readonly apiUrl: string;
  readonly profile: string;
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly email: string;
  };
  readonly workspaceId: string | null;
};

function host(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function renderTokenLogin(ui: Ui, result: TokenAuthResult): string[] {
  const { theme, glyphs } = ui;
  return [
    "",
    `  ${theme.success(glyphs.tick)} Authenticated as ${theme.strong(result.user.name)} ${theme.muted(glyphs.separator)} ${result.user.email}`,
    "",
    `    ${theme.muted("Method".padEnd(10))} token`,
    `    ${theme.muted("Server".padEnd(10))} ${host(result.apiUrl)}`,
    `    ${theme.muted("Profile".padEnd(10))} ${result.profile}`,
    `    ${theme.muted("Workspace".padEnd(10))} ${result.workspaceId ?? theme.muted("none selected")}`,
    "",
  ];
}

function pickWorkspaceId(
  workspaces: ReadonlyArray<{ readonly id: string; readonly slug: string }>,
  requested: string | undefined,
  previous: string | undefined,
): string | null {
  if (requested) {
    const match = workspaces.find(
      (ws) => ws.id === requested || ws.slug === requested,
    );
    if (match) return match.id;
  }
  if (previous && workspaces.some((ws) => ws.id === previous)) {
    return previous;
  }
  if (workspaces.length === 1 && workspaces[0]) {
    return workspaces[0].id;
  }
  return null;
}

function toSafeUser(user: CurrentUser) {
  return { id: user.id, name: user.name, email: user.email };
}

const loginWithToken = Effect.fn("command.auth.login.token")(function* (
  rawToken: string,
) {
  const session = yield* Session;
  const store = yield* ConfigStore;

  if (Option.isSome(session.configProblem)) {
    return yield* Effect.fail(session.configProblem.value);
  }

  const credentials: Credentials = {
    token: Redacted.make(rawToken),
    source: "flag",
  };

  const user = yield* withSpinner("Verifying token")(
    getCurrentUser(credentials),
  );
  const workspaces = yield* withSpinner("Loading workspaces")(
    listWorkspaces(credentials),
  );

  const requestedWorkspace = Option.getOrUndefined(session.workspace)?.id;
  const workspaceId = pickWorkspaceId(
    workspaces,
    requestedWorkspace,
    session.profile?.workspaceId,
  );
  const safeUser = toSafeUser(user);

  yield* store.save(
    withProfile(session.config, session.profileName, () => ({
      apiUrl: session.apiUrl,
      webUrl: session.webUrl,
      token: rawToken,
      user: safeUser,
      ...(workspaceId ? { workspaceId } : {}),
    })),
  );

  const summary: TokenAuthResult = redactDeep({
    authenticated: true,
    method: "token",
    apiUrl: session.apiUrl,
    profile: session.profileName,
    user: safeUser,
    workspaceId,
  });

  yield* emit(summary, renderTokenLogin);
});

export const runAuthLogin = Effect.fn("command.auth.login")(
  function* (options: {
    readonly browser: boolean;
    readonly token?: Option.Option<Redacted.Redacted<string>>;
  }) {
    const flagToken =
      options.token !== undefined
        ? options.token
        : Option.flatten(yield* Effect.serviceOption(TokenFlag));

    if (Option.isNone(flagToken)) {
      return yield* runLogin({ browser: options.browser });
    }

    const rawToken = Redacted.value(flagToken.value).trim();
    if (!rawToken) {
      return yield* new InvalidArgument({
        message: "The --token value cannot be empty.",
        hint: "Pass a valid API key or access token with --token.",
      });
    }

    yield* loginWithToken(rawToken);
  },
);

export const authLogin = Command.make(
  "login",
  {
    noBrowser: Flag.Boolean("no-browser").pipe(
      Flag.withDescription(
        "Print the sign-in link instead of opening a browser",
      ),
      Flag.withDefault(false),
    ),
  },
  ({ noBrowser }) =>
    Effect.gen(function* () {
      const token = yield* TokenFlag;
      return yield* runAuthLogin({ browser: !noBrowser, token });
    }),
).pipe(
  Command.withDescription(
    "Sign in with a browser or persist a verified --token",
  ),
  Command.provide(ApiLayer),
);
