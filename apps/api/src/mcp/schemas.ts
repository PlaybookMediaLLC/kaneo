import { z } from "../openapi";

// Redirect URIs are attacker-supplied during dynamic client registration, so
// anything that could turn into script execution or credential leakage is
// rejected: fragments, embedded credentials, and script-bearing schemes.
// Plain http is allowed only for loopback, per OAuth 2.1 for native apps.
function isValidRedirectUri(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.hash || url.username || url.password) return false;
    if (["javascript:", "data:", "file:", "vbscript:"].includes(url.protocol)) {
      return false;
    }
    if (url.protocol === "http:") {
      return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    }
    return (
      url.protocol === "https:" || /^[a-z][a-z0-9+.-]*:$/.test(url.protocol)
    );
  } catch {
    return false;
  }
}

const redirectUriSchema = z
  .string()
  .max(2048)
  .refine(isValidRedirectUri, "Invalid redirect URI");

const redirectUriRules =
  "Up to 2048 characters. Must use https, http on a loopback host (`localhost`, `127.0.0.1` or `[::1]`), or a custom app scheme; URIs with a fragment or embedded credentials, and the `javascript:`, `data:`, `file:` and `vbscript:` schemes, are rejected.";

// Clients such as Claude also ask for refresh_token. The server never issues
// one, so the grant is accepted here and omitted from the registration response.
export const clientRegistrationSchema = z.object({
  redirect_uris: z
    .array(redirectUriSchema)
    .min(1)
    .max(10)
    .openapi({
      description: `Redirect URIs the client may use, from 1 to 10. ${redirectUriRules}`,
      example: ["http://127.0.0.1:33418/callback"],
    }),
  client_name: z.string().max(100).optional().openapi({
    description:
      "Name shown on the consent page, up to 100 characters. When omitted, the consent page shows `MCP client`.",
    example: "Example MCP Client",
  }),
  token_endpoint_auth_method: z.literal("none").optional().openapi({
    description:
      "Token endpoint authentication method. Only `none` is supported: clients are public and hold no secret.",
    example: "none",
  }),
  grant_types: z
    .array(z.enum(["authorization_code", "refresh_token"]))
    .max(2)
    .refine(
      (types) => types.includes("authorization_code"),
      "grant_types must include authorization_code",
    )
    .optional()
    .openapi({
      description:
        "Grant types the client wants. Must include `authorization_code`. `refresh_token` is accepted, but no refresh tokens are issued, so it is left out of the response.",
      example: ["authorization_code"],
    }),
  response_types: z
    .array(z.literal("code"))
    .min(1)
    .max(1)
    .optional()
    .openapi({
      description:
        'Response types the client wants. Must be `["code"]` when sent.',
      example: ["code"],
    }),
});

export const authorizationQuerySchema = z.object({
  response_type: z.literal("code").openapi({
    description: "OAuth response type. Must be `code`.",
    example: "code",
  }),
  client_id: z.string().min(1).max(128).openapi({
    description: "Client ID returned by client registration.",
    example: "3f6c2a9e-8b1d-4c7a-9e2f-5d4b6a1c0e93",
  }),
  redirect_uri: redirectUriSchema.openapi({
    description: `Redirect URI to send the code or error to. Must exactly match one of the client's registered redirect URIs. ${redirectUriRules}`,
    example: "http://127.0.0.1:33418/callback",
  }),
  code_challenge: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .openapi({
      description:
        "PKCE code challenge: the unpadded base64url SHA-256 hash of the client's code verifier, exactly 43 characters.",
      example: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    }),
  code_challenge_method: z.literal("S256").openapi({
    description: "PKCE challenge method. Only `S256` is accepted.",
    example: "S256",
  }),
  state: z.string().optional().openapi({
    description:
      "Opaque client state, returned unchanged. The complete authorization URL is limited to 8 KiB.",
    example: "af0ifjsldkj",
  }),
});

export const authorizationRequestParamSchema = z.object({
  requestId: z.string().min(1).max(128).openapi({
    description:
      "ID of the pending consent request, passed to the consent page as its `request_id` query parameter. Requests expire 10 minutes after authorization starts.",
    example: "7d2e4b1a-5c3f-4e8d-9a6b-0f1c2d3e4a5b",
  }),
});

export const authorizationDecisionSchema = z.object({
  approved: z.boolean().openapi({
    description:
      "`true` approves the request and issues an authorization code; `false` denies it.",
    example: true,
  }),
});

export const oauthErrorSchema = z
  .object({
    error: z.string().openapi({
      description:
        "OAuth error code, such as `invalid_request`, `invalid_client_metadata`, `invalid_redirect_uri`, `invalid_client`, `invalid_or_expired_request`, `invalid_origin`, `unauthorized` or `temporarily_unavailable`.",
      example: "invalid_request",
    }),
    error_description: z.string().optional().openapi({
      description:
        "Human-readable detail, such as the field that failed validation. Absent for most errors.",
      example: "redirect_uri: Invalid redirect URI",
    }),
  })
  .openapi("OAuthError", {
    description: "An OAuth error in the RFC 6749 and RFC 7591 format.",
  });

export const clientRegistrationResponseSchema = z
  .object({
    client_id: z.string().openapi({
      description:
        "ID of the registered client, a UUID. Registrations expire after 30 days; register again when authorization fails with `invalid_client`.",
      example: "3f6c2a9e-8b1d-4c7a-9e2f-5d4b6a1c0e93",
    }),
    client_id_issued_at: z.number().openapi({
      description:
        "Time the client was registered, in seconds since the Unix epoch.",
      example: 1795689720,
    }),
    redirect_uris: z.array(z.string()).openapi({
      description: "Redirect URIs registered for the client.",
      example: ["http://127.0.0.1:33418/callback"],
    }),
    client_name: z.string().optional().openapi({
      description: "Name given at registration. Absent when none was given.",
      example: "Example MCP Client",
    }),
    token_endpoint_auth_method: z.literal("none").openapi({
      description: "Always `none`: the client is public and holds no secret.",
      example: "none",
    }),
    grant_types: z.array(z.literal("authorization_code")).openapi({
      description: 'Always `["authorization_code"]`.',
      example: ["authorization_code"],
    }),
    response_types: z.array(z.literal("code")).openapi({
      description: 'Always `["code"]`.',
      example: ["code"],
    }),
  })
  .openapi("McpClientRegistration", {
    description: "A public OAuth client registered for the MCP endpoint.",
  });

export const authorizationRequestResponseSchema = z
  .object({
    client_name: z.string().openapi({
      description:
        "Name the client registered with, or `MCP client` when it gave none.",
      example: "Example MCP Client",
    }),
    redirect_uri: z.string().openapi({
      description:
        "Redirect URI the browser is sent back to after the decision.",
      example: "http://127.0.0.1:33418/callback",
    }),
  })
  .openapi("McpAuthorizationRequest", {
    description:
      "A pending MCP authorization request awaiting the user's consent.",
  });

export const authorizationDecisionResponseSchema = z
  .object({
    redirect: z.string().openapi({
      description:
        "Where to send the browser next: back to the client with a code on approval, or with an error on denial.",
      example:
        "http://127.0.0.1:33418/callback?code=5b9e2c7d-1f4a-4e6b-8c3d-2a7f9e0b1c4d&state=af0ifjsldkj",
    }),
  })
  .openapi("McpAuthorizationDecision", {
    description:
      "The result of approving or denying an MCP authorization request.",
  });
