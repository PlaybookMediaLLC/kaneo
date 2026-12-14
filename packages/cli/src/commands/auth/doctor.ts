import { existsSync } from "node:fs";
import { Effect, Layer, Option } from "effect";
import { Command } from "effect/cli";
import { FetchHttpClient } from "effect/http";
import { getCurrentUser, listWorkspaces } from "../../api/endpoints.js";
import { getQuillsContext, getQuillsSettings } from "../../api/quills-api.js";
import { ConfigStore } from "../../config/config-store.js";
import { missingOperations } from "../../doctor/compare-operations.js";
import { fetchPublic } from "../../doctor/fetch-public.js";
import { REQUIRED_OPERATIONS } from "../../doctor/required-operations.js";
import { describeError } from "../../errors/describe.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep, redactSecrets } from "../../render/redact.js";
import type { Ui } from "../../render/ui.js";
import { truncate } from "../../render/width.js";
import { Session, type SessionShape } from "../../services/session.js";
import { ApiLayer } from "../api-layer.js";

export type AuthDoctorCheckName =
  | "config"
  | "server"
  | "compatibility"
  | "auth"
  | "quillsContext"
  | "quillsModules";

export type AuthDoctorCheck = {
  readonly name: AuthDoctorCheckName;
  readonly ok: boolean;
  readonly detail: string;
  readonly missing?: ReadonlyArray<string>;
  readonly modules?: Readonly<Record<string, boolean>>;
};

export type AuthDoctorResult = {
  readonly ok: boolean;
  readonly apiUrl: string;
  readonly workspaceId: string | null;
  readonly checks: ReadonlyArray<AuthDoctorCheck>;
};

const LABELS: Readonly<Record<AuthDoctorCheckName, string>> = {
  config: "Config file",
  server: "Server health",
  compatibility: "OpenAPI compatibility",
  auth: "Authentication",
  quillsContext: "Workspace context",
  quillsModules: "Workspace modules",
};

const LABEL_WIDTH = Math.max(
  ...Object.values(LABELS).map((label) => label.length),
);

const AUTH_METHOD_LABELS = {
  flag: "--token",
  env: "environment API key",
  profile: "stored login",
} as const;

function host(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function skipped(name: AuthDoctorCheckName, reason: string): AuthDoctorCheck {
  return { name, ok: false, detail: `Skipped because ${reason}` };
}

function checkConfig(session: SessionShape, path: string): AuthDoctorCheck {
  if (Option.isSome(session.configProblem)) {
    return {
      name: "config",
      ok: false,
      detail: redactSecrets(describeError(session.configProblem.value).message),
    };
  }
  return {
    name: "config",
    ok: true,
    detail: existsSync(path) ? path : `${path} (not created yet)`,
  };
}

const checkServer = Effect.fn("auth.doctor.server")(function* (apiUrl: string) {
  const response = yield* Effect.result(fetchPublic(`${apiUrl}/api/health`));
  if (response._tag === "Failure") {
    return {
      name: "server",
      ok: false,
      detail: redactSecrets(
        `Could not reach ${host(apiUrl)} (${response.failure})`,
      ),
    } satisfies AuthDoctorCheck;
  }
  const { status, milliseconds } = response.success;
  return {
    name: "server",
    ok: status >= 200 && status < 300,
    detail:
      status >= 200 && status < 300
        ? `${host(apiUrl)} responded in ${milliseconds} ms`
        : `${host(apiUrl)} answered ${status} on /api/health`,
  } satisfies AuthDoctorCheck;
});

const checkCompatibility = Effect.fn("auth.doctor.compatibility")(function* (
  apiUrl: string,
) {
  const response = yield* Effect.result(fetchPublic(`${apiUrl}/api/openapi`));
  if (response._tag === "Failure") {
    return {
      name: "compatibility",
      ok: false,
      detail: redactSecrets(
        `Could not load /api/openapi (${response.failure})`,
      ),
    } satisfies AuthDoctorCheck;
  }
  const missing =
    response.success.status >= 200 && response.success.status < 300
      ? missingOperations(REQUIRED_OPERATIONS, response.success.body)
      : undefined;
  if (!missing) {
    return {
      name: "compatibility",
      ok: false,
      detail: "The server does not publish /api/openapi.",
    } satisfies AuthDoctorCheck;
  }
  const total = REQUIRED_OPERATIONS.length;
  if (missing.length === 0) {
    return {
      name: "compatibility",
      ok: true,
      detail: `All ${total} required operations are available`,
    } satisfies AuthDoctorCheck;
  }
  return {
    name: "compatibility",
    ok: false,
    detail: `Missing ${missing.length} of ${total} operations.`,
    missing: missing.map((op) => `${op.method} ${op.path}`),
  } satisfies AuthDoctorCheck;
});

const checkAuth = Effect.fn("auth.doctor.auth")(function* (
  session: SessionShape,
) {
  const credentials = Option.getOrUndefined(session.credentials);
  if (!credentials) {
    return {
      name: "auth",
      ok: false,
      detail: "Not signed in. Run auth login or pass --token.",
    } satisfies AuthDoctorCheck;
  }
  const user = yield* Effect.result(getCurrentUser());
  if (user._tag === "Failure") {
    return {
      name: "auth",
      ok: false,
      detail: redactSecrets(describeError(user.failure).message),
    } satisfies AuthDoctorCheck;
  }
  return {
    name: "auth",
    ok: true,
    detail: `${user.success.name} (${user.success.email}) via ${AUTH_METHOD_LABELS[credentials.source]}`,
  } satisfies AuthDoctorCheck;
});

const resolveDoctorWorkspaceId = Effect.fn("auth.doctor.workspaceId")(
  function* (session: SessionShape) {
    if (Option.isSome(session.workspace)) {
      return session.workspace.value.id;
    }
    const list = yield* Effect.result(listWorkspaces());
    if (
      list._tag === "Success" &&
      list.success.length === 1 &&
      list.success[0]
    ) {
      return list.success[0].id;
    }
    return null;
  },
);

const checkQuillsContext = Effect.fn("auth.doctor.quillsContext")(function* (
  workspaceId: string | null,
) {
  if (!workspaceId) {
    return {
      name: "quillsContext",
      ok: false,
      detail: "No workspace selected. Pass -w <workspace> or select a default.",
    } satisfies AuthDoctorCheck;
  }
  const context = yield* Effect.result(getQuillsContext(workspaceId));
  if (context._tag === "Failure") {
    return {
      name: "quillsContext",
      ok: false,
      detail: redactSecrets(describeError(context.failure).message),
    } satisfies AuthDoctorCheck;
  }
  return {
    name: "quillsContext",
    ok: true,
    detail: `${context.success.workspace.name} (${context.success.workspace.slug})`,
  } satisfies AuthDoctorCheck;
});

const checkQuillsModules = Effect.fn("auth.doctor.quillsModules")(function* (
  workspaceId: string | null,
) {
  if (!workspaceId) {
    return skipped("quillsModules", "no workspace is selected");
  }
  const settings = yield* Effect.result(getQuillsSettings(workspaceId));
  if (settings._tag === "Failure") {
    return {
      name: "quillsModules",
      ok: false,
      detail: redactSecrets(describeError(settings.failure).message),
    } satisfies AuthDoctorCheck;
  }
  const modules: Record<string, boolean> = {};
  const enabled: string[] = [];
  for (const [key, value] of Object.entries(settings.success.modules)) {
    if (typeof value === "boolean") {
      modules[key] = value;
      if (value) enabled.push(key);
    }
  }
  return {
    name: "quillsModules",
    ok: true,
    detail:
      enabled.length > 0
        ? `Enabled: ${enabled.join(", ")}`
        : "No optional modules enabled",
    modules,
  } satisfies AuthDoctorCheck;
});

export function renderAuthDoctor(ui: Ui, result: AuthDoctorResult): string[] {
  const { theme, glyphs } = ui;
  const detailWidth = Math.max(16, ui.caps.columns - LABEL_WIDTH - 7);
  const lines = [""];
  for (const check of result.checks) {
    const mark = check.ok
      ? theme.success(glyphs.tick)
      : theme.danger(glyphs.cross);
    lines.push(
      `  ${mark} ${LABELS[check.name].padEnd(LABEL_WIDTH)}  ${truncate(check.detail, detailWidth, glyphs.ellipsis)}`,
    );
  }
  const failed = result.checks.filter((check) => !check.ok).length;
  lines.push(
    "",
    failed === 0
      ? `  ${theme.success(glyphs.tick)} ${theme.strong("All checks passed")}`
      : `  ${theme.danger(glyphs.cross)} ${theme.strong(`${failed} of ${result.checks.length} checks failed`)}`,
    "",
  );
  return lines;
}

const runAccountAndApiChecks = Effect.fn("auth.doctor.accountAndApi")(
  function* (session: SessionShape, serverOk: boolean) {
    return yield* withSpinner("Checking account and API")(
      Effect.all(
        serverOk
          ? [checkAuth(session), checkCompatibility(session.apiUrl)]
          : [
              Effect.succeed(skipped("auth", "the server is unreachable")),
              Effect.succeed(
                skipped("compatibility", "the server is unreachable"),
              ),
            ],
        { concurrency: 2 },
      ),
    );
  },
);

const runWorkspaceDoctorChecks = Effect.fn("auth.doctor.workspace")(function* (
  session: SessionShape,
  serverOk: boolean,
  authOk: boolean,
) {
  const workspaceId = authOk
    ? yield* resolveDoctorWorkspaceId(session)
    : (Option.getOrUndefined(session.workspace)?.id ?? null);

  const unavailableReason = serverOk
    ? "you are not signed in"
    : "the server is unreachable";

  const quillsContext = authOk
    ? yield* withSpinner("Checking workspace context")(
        checkQuillsContext(workspaceId),
      )
    : skipped("quillsContext", unavailableReason);

  const quillsModules = quillsContext.ok
    ? yield* withSpinner("Checking workspace modules")(
        checkQuillsModules(workspaceId),
      )
    : skipped(
        "quillsModules",
        authOk ? "the workspace context check failed" : unavailableReason,
      );

  return { workspaceId, quillsContext, quillsModules };
});

export const runAuthDoctor = Effect.fn("command.auth.doctor")(function* () {
  const session = yield* Session;
  const store = yield* ConfigStore;

  const config = checkConfig(session, store.path);
  const server = yield* withSpinner(`Checking ${host(session.apiUrl)}`)(
    checkServer(session.apiUrl),
  );
  const [auth, compatibility] = yield* runAccountAndApiChecks(
    session,
    server.ok,
  );
  const { workspaceId, quillsContext, quillsModules } =
    yield* runWorkspaceDoctorChecks(session, server.ok, auth.ok);

  const checks: ReadonlyArray<AuthDoctorCheck> = [
    config,
    server,
    compatibility,
    auth,
    quillsContext,
    quillsModules,
  ];
  const ok = checks.every((check) => check.ok);

  const payload: AuthDoctorResult = redactDeep({
    ok,
    apiUrl: session.apiUrl,
    workspaceId,
    checks,
  });

  yield* emit(payload, renderAuthDoctor);

  if (!ok) {
    yield* Effect.sync(() => {
      process.exitCode = 1;
    });
  }
});

export const authDoctor = Command.make("doctor", {}, () =>
  runAuthDoctor(),
).pipe(
  Command.withDescription(
    "Verify server health, OpenAPI compatibility, auth, and workspace modules",
  ),
  Command.provide(Layer.mergeAll(ApiLayer, FetchHttpClient.layer)),
);
