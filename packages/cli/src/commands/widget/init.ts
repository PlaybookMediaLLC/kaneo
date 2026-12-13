import { join } from "node:path";
import { Effect, Option } from "effect";
import { Command, Flag } from "effect/cli";
import { emit } from "../../output/emit.js";
import { CliEnvironment } from "../../services/cli-environment.js";
import { Session } from "../../services/session.js";
import { ApiLayer } from "../api-layer.js";
import {
  buildEmbedGuide,
  detectFramework,
  envPrefixForFramework,
  signWidgetJwt,
  upsertEnvFile,
  type DetectedFramework,
} from "./helpers.js";

interface WidgetInitResult {
  instanceUrl: string;
  workspace: string;
  framework: DetectedFramework;
  redeemed: boolean;
  envFile: string | null;
  envKeysWritten: string[];
  tokenVerified: boolean | null;
  scriptTag: string;
  cspLine: string;
  frameworkHint: string;
}

function renderWidgetInit(result: WidgetInitResult): readonly string[] {
  return [
    `Albus widget setup for workspace "${result.workspace}" (${result.instanceUrl})`,
    `Detected stack: ${result.framework}`,
    ...(result.redeemed
      ? [
          "Install code redeemed: signing secret retrieved (kept out of stdout).",
        ]
      : []),
    ...(result.envFile
      ? [`Updated ${result.envFile}: ${result.envKeysWritten.join(", ")}`]
      : []),
    ...(result.tokenVerified === true
      ? ["Dry-run token check: PASS (/widget/verify-token accepted HS256 JWT)"]
      : result.tokenVerified === false
        ? ["Dry-run token check: FAIL (/widget/verify-token rejected token)"]
        : []),
    "",
    "1-tag drop-in snippet:",
    result.scriptTag,
    "",
    `Next step: ${result.frameworkHint}`,
    "",
    `CSP (if strict): ${result.cspLine}`,
  ];
}

async function redeemCode(
  origin: string,
  workspace: string,
  code: string,
): Promise<{ signingSecret: string }> {
  const url = `${origin}/api/quills-public/${encodeURIComponent(workspace)}/widget/install-context`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) {
    throw new Error(`Install code redemption failed (HTTP ${res.status})`);
  }
  const body = (await res.json()) as { signingSecret?: string };
  if (!body?.signingSecret) {
    throw new Error("Install context response did not include signingSecret");
  }
  return { signingSecret: body.signingSecret };
}

async function dryRunVerify(
  origin: string,
  workspace: string,
  secret: string,
): Promise<boolean> {
  const jwt = signWidgetJwt(
    { sub: "cli-dry-run", email: "verify@example.com", name: "CLI Check" },
    secret,
  );
  const url = `${origin}/api/quills-public/${encodeURIComponent(workspace)}/widget/verify-token`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ssoToken: jwt }),
  });
  if (!res.ok) return false;
  const body = (await res.json().catch(() => null)) as {
    valid?: boolean;
  } | null;
  return body?.valid === true;
}

const codeFlag = Flag.String("code").pipe(
  Flag.withDescription(
    "Short-lived install pairing code (qbi_...) from Settings > Share > Widget embed",
  ),
  Flag.optional,
);
const urlFlag = Flag.String("url").pipe(
  Flag.withDescription(
    "Albus instance origin URL (overrides active CLI server)",
  ),
  Flag.optional,
);
const dirFlag = Flag.String("dir").pipe(
  Flag.withDescription(
    "Target project directory (defaults to current directory)",
  ),
  Flag.optional,
);
const writeEnvFlag = Flag.Boolean("write-env").pipe(
  Flag.withDescription(
    "Write QUILLS_WIDGET_SECRET and public vars to .env.local",
  ),
  Flag.withDefault(false),
);

function writeWidgetEnv(input: {
  cwd: string;
  framework: DetectedFramework;
  instanceUrl: string;
  workspace: string;
  secret?: string;
}): { envFile: string; envKeysWritten: string[] } {
  const prefix = envPrefixForFramework(input.framework);
  const entries: Record<string, string> = {
    ...(input.secret ? { QUILLS_WIDGET_SECRET: input.secret } : {}),
    [`${prefix}QUILLS_URL`]: input.instanceUrl,
    [`${prefix}QUILLS_WORKSPACE`]: input.workspace,
  };
  const envFile = join(input.cwd, ".env.local");
  return {
    envFile,
    envKeysWritten: upsertEnvFile(envFile, entries).updatedKeys,
  };
}

const runWidgetInit = Effect.fn("command.widget.init")(function* (args: {
  code: Option.Option<string>;
  url: Option.Option<string>;
  dir: Option.Option<string>;
  writeEnv: boolean;
}) {
  const session = yield* Session;
  const cliEnv = yield* CliEnvironment;
  const cwd = Option.getOrElse(args.dir, () => cliEnv.cwd);
  const instanceUrl = Option.getOrElse(args.url, () => session.apiUrl)
    .replace(/\/api\/?$/, "")
    .replace(/\/+$/, "");
  const workspace = Option.getOrUndefined(session.workspace)?.id;
  if (!workspace) {
    return yield* Effect.fail(
      new Error(
        "Workspace is required. Pass --workspace <slug-or-id> (or run `kaneo workspace use <id>`).",
      ),
    );
  }
  const framework = detectFramework(cwd);
  const code = Option.getOrUndefined(args.code);

  const secret = code
    ? (yield* Effect.tryPromise({
        try: () => redeemCode(instanceUrl, workspace, code),
        catch: (e) => (e instanceof Error ? e : new Error(String(e))),
      })).signingSecret
    : undefined;
  const written = args.writeEnv
    ? writeWidgetEnv({ cwd, framework, instanceUrl, workspace, secret })
    : { envFile: null, envKeysWritten: [] };
  const tokenVerified = secret
    ? yield* Effect.tryPromise({
        try: () => dryRunVerify(instanceUrl, workspace, secret),
        catch: () => new Error("verify-token request failed"),
      }).pipe(Effect.orElseSucceed(() => false))
    : null;

  const result: WidgetInitResult = {
    instanceUrl,
    workspace,
    framework,
    redeemed: Boolean(code && secret),
    ...written,
    tokenVerified,
    ...buildEmbedGuide(framework, instanceUrl, workspace),
  };
  yield* emit(result, (_ui, value) => renderWidgetInit(value));
});

export const widgetInit = Command.make(
  "init",
  {
    code: codeFlag,
    url: urlFlag,
    dir: dirFlag,
    writeEnv: writeEnvFlag,
  },
  runWidgetInit,
).pipe(
  Command.withDescription(
    "Redeem a widget install code, detect your framework, write .env.local, and verify JWT signing",
  ),
  Command.provide(ApiLayer),
);
