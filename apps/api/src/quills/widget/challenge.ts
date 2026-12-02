import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import {
  CHALLENGE_PROVIDERS,
  mintPowChallenge,
  parseWidgetAntiSpam,
} from "../framework/anti-spam";
import { widgetEnabled } from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";

// Issues a short-lived anti-spam challenge for the widget (#320). Self-hosted deployments default
// to stateless HMAC-signed SHA-256 Proof-of-Work; workspaces may alternatively configure Turnstile.

const requestChallenge = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/widget/challenge",
  operationId: "createQuillsWidgetChallenge",
  summary: "Issue an anti-spam challenge for the widget",
  description:
    "Issues the anti-spam challenge that the widget solves when the anti-spam check asks for one (challenge mode always, or adaptive under load), for example before an anonymous session or a new conversation. Needs no credential. Returns a stateless SHA-256 proof-of-work challenge bound to the workspace and client IP, valid for 5 minutes, or the Turnstile site key when the workspace uses Turnstile. For pow, find a nonce such that SHA-256 of `<token>:<nonce>` starts with `difficulty` zero bits. Writes nothing. Limited to 60 requests per client IP and workspace per 10 minutes.",
  action: "create",
  rateLimit: { limit: 60, windowSeconds: 600 },
  response: z.object({
    provider: z.enum(CHALLENGE_PROVIDERS).openapi({
      description:
        "pow: solve the proof-of-work challenge in token. turnstile: run Cloudflare Turnstile with siteKey.",
      example: "pow",
    }),
    token: z.string().nullable().openapi({
      description:
        "The signed proof-of-work challenge to solve and send back with the nonce. Null for turnstile.",
    }),
    difficulty: z.number().int().nullable().openapi({
      description:
        "The number of leading zero bits the solution hash needs. Null for turnstile.",
      example: 14,
    }),
    expiresAt: z.string().nullable().openapi({
      description:
        "When the proof-of-work challenge expires, ISO 8601 UTC. Null for turnstile.",
      example: "2026-11-30T14:10:00.000Z",
    }),
    siteKey: z.string().nullable().openapi({
      description:
        "The instance's Cloudflare Turnstile site key. Null for pow, or when the instance has none.",
      example: null,
    }),
  }),
  allowKeys: ["token"],
  responseDescription: "The anti-spam challenge to solve",
  errors: { 404: "The widget is off" },
  event: {
    none: "Stateless anti-spam challenge issuance writes no workspace state",
  },
  handler: async ({ db, workspaceId, request }) => {
    const [row] = await db
      .select({ widgetConfig: settings.widgetConfig })
      .from(settings)
      .limit(1);
    if (!row || !widgetEnabled(row.widgetConfig)) {
      throw new HTTPException(404, { message: "Workspace not found" });
    }
    const antiSpam = parseWidgetAntiSpam(row.widgetConfig);
    if (antiSpam.challengeProvider === "turnstile") {
      return {
        provider: "turnstile" as const,
        token: null,
        difficulty: null,
        expiresAt: null,
        siteKey: process.env.CLOUDFLARE_TURNSTILE_SITE_KEY ?? null,
      };
    }
    const pow = mintPowChallenge(workspaceId, request.ip);
    return {
      provider: "pow" as const,
      token: pow.token,
      difficulty: pow.difficulty,
      expiresAt: pow.expiresAt,
      siteKey: null,
    };
  },
});

export default apiRouter().openapi(...requestChallenge);
