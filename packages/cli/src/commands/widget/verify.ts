import { Effect, Option, Redacted } from "effect";
import { Command, Flag } from "effect/cli";
import { emit } from "../../output/emit.js";
import { Session } from "../../services/session.js";
import { ApiLayer } from "../api-layer.js";
import { checkCspHeader, signWidgetJwt } from "./helpers.js";

interface VerifyCheck {
  name: string;
  ok: boolean;
  detail: string;
}

interface WidgetVerifyResult {
  ok: boolean;
  instanceUrl: string;
  workspace: string;
  checks: VerifyCheck[];
}

function renderWidgetVerify(result: WidgetVerifyResult): readonly string[] {
  const header = `Widget verification for "${result.workspace}" (${result.instanceUrl})`;
  const rows = result.checks.map(
    (c) => `  ${c.ok ? "✓" : "✗"} ${c.name}: ${c.detail}`,
  );
  return [header, ...rows];
}

async function checkConfig(
  origin: string,
  workspace: string,
): Promise<VerifyCheck> {
  const url = `${origin}/api/quills-public/${encodeURIComponent(workspace)}/widget/config.json`;
  try {
    const res = await fetch(url);
    if (!res.ok)
      return { name: "config.json", ok: false, detail: `HTTP ${res.status}` };
    const body = (await res.json()) as { enabled?: boolean };
    return {
      name: "config.json",
      ok: body?.enabled === true,
      detail: body?.enabled === true ? "Widget enabled" : "Widget is disabled",
    };
  } catch (err) {
    return { name: "config.json", ok: false, detail: String(err) };
  }
}

async function checkSdkScript(
  origin: string,
  workspace: string,
): Promise<VerifyCheck> {
  const shortUrl = `${origin}/widget/${encodeURIComponent(workspace)}.js`;
  const fullUrl = `${origin}/api/quills-public/${encodeURIComponent(workspace)}/widget/sdk.js`;
  for (const url of [shortUrl, fullUrl]) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return { name: "sdk.js", ok: true, detail: `Reachable at ${url}` };
      }
    } catch {
      // Try next URL.
    }
  }
  return {
    name: "sdk.js",
    ok: false,
    detail: `Unreachable at ${shortUrl} and ${fullUrl}`,
  };
}

async function checkTokenDryRun(
  origin: string,
  workspace: string,
  secret: string,
): Promise<VerifyCheck> {
  try {
    const jwt = signWidgetJwt(
      { sub: "cli-verify", email: "verify@example.com" },
      secret,
    );
    const url = `${origin}/api/quills-public/${encodeURIComponent(workspace)}/widget/verify-token`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ssoToken: jwt }),
    });
    const body = (await res.json().catch(() => null)) as {
      valid?: boolean;
    } | null;
    return {
      name: "verify-token",
      ok: res.ok && body?.valid === true,
      detail:
        res.ok && body?.valid === true
          ? "HS256 signing secret matches workspace"
          : `Rejected (HTTP ${res.status})`,
    };
  } catch (err) {
    return { name: "verify-token", ok: false, detail: String(err) };
  }
}

async function checkHostSite(
  siteUrl: string,
  origin: string,
): Promise<VerifyCheck> {
  try {
    const res = await fetch(siteUrl);
    if (!res.ok)
      return {
        name: "host-csp",
        ok: false,
        detail: `Site returned HTTP ${res.status}`,
      };
    const csp = res.headers.get("content-security-policy");
    const parsed = checkCspHeader(csp, origin);
    return {
      name: "host-csp",
      ok: parsed.ok,
      detail: parsed.ok
        ? csp
          ? `CSP allows ${origin}`
          : "No blocking CSP header detected"
        : `CSP missing ${origin} in: ${parsed.missing.join(", ")}`,
    };
  } catch (err) {
    return { name: "host-csp", ok: false, detail: String(err) };
  }
}

const urlFlag = Flag.String("url").pipe(
  Flag.withDescription("Albus instance origin URL"),
  Flag.optional,
);
const siteFlag = Flag.String("site").pipe(
  Flag.withDescription("Optional live host page URL to inspect CSP headers"),
  Flag.optional,
);
const secretFlag = Flag.Redacted("secret").pipe(
  Flag.withDescription(
    "Optional widget signing secret for dry-run /verify-token check (defaults to QUILLS_WIDGET_SECRET)",
  ),
  Flag.optional,
);

const runWidgetVerify = Effect.fn("command.widget.verify")(function* (args: {
  url: Option.Option<string>;
  site: Option.Option<string>;
  secret: Option.Option<Redacted.Redacted<string>>;
}) {
  const session = yield* Session;
  const instanceUrl = Option.getOrElse(args.url, () => session.apiUrl)
    .replace(/\/api\/?$/, "")
    .replace(/\/+$/, "");
  const workspace = Option.getOrUndefined(session.workspace)?.id;
  if (!workspace) {
    return yield* Effect.fail(
      new Error("Workspace is required. Pass --workspace <slug-or-id>."),
    );
  }
  const secretValue =
    Option.match(args.secret, {
      onNone: () => process.env.QUILLS_WIDGET_SECRET,
      onSome: (s) => Redacted.value(s),
    }) ?? undefined;
  const siteUrl = Option.getOrUndefined(args.site);

  const checks = yield* Effect.promise(async () => {
    const list: VerifyCheck[] = [
      await checkConfig(instanceUrl, workspace),
      await checkSdkScript(instanceUrl, workspace),
    ];
    if (secretValue) {
      list.push(await checkTokenDryRun(instanceUrl, workspace, secretValue));
    }
    if (siteUrl) {
      list.push(await checkHostSite(siteUrl, instanceUrl));
    }
    return list;
  });

  const result: WidgetVerifyResult = {
    ok: checks.every((c) => c.ok),
    instanceUrl,
    workspace,
    checks,
  };
  yield* emit(result, (_ui, value) => renderWidgetVerify(value));
});

export const widgetVerify = Command.make(
  "verify",
  {
    url: urlFlag,
    site: siteFlag,
    secret: secretFlag,
  },
  runWidgetVerify,
).pipe(
  Command.withDescription(
    "Verify widget config.json, sdk.js reachability, HS256 token signing, and host CSP headers",
  ),
  Command.provide(ApiLayer),
);
