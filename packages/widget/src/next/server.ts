import {
  createQuillsWebTokenHandler,
  signQuillsIdentityToken,
  verifyQuillsTokenDryRun,
  type QuillsCompanyClaim,
  type QuillsIdentityClaims,
  type SignQuillsTokenOptions,
  type VerifyTokenDryRunResult,
  type WebTokenHandlerOptions,
} from "../server/index.js";

export {
  signQuillsIdentityToken,
  signQuillsIdentityToken as signAlbusIdentityToken,
  createQuillsWebTokenHandler as createQuillsTokenRoute,
  createQuillsWebTokenHandler as createAlbusTokenRoute,
  verifyQuillsTokenDryRun,
  verifyQuillsTokenDryRun as verifyAlbusTokenDryRun,
};
export type {
  QuillsCompanyClaim,
  QuillsCompanyClaim as AlbusCompanyClaim,
  QuillsIdentityClaims,
  QuillsIdentityClaims as AlbusIdentityClaims,
  SignQuillsTokenOptions,
  SignQuillsTokenOptions as SignAlbusTokenOptions,
  VerifyTokenDryRunResult,
  WebTokenHandlerOptions,
};

export interface NextProxyRewrite {
  source: string;
  destination: string;
}

/**
 * Generates the `rewrites().beforeFiles` entry for `next.config.ts` so widget assets and API
 * calls stay same-origin (bypassing ad blockers and cross-origin COEP/CSP friction).
 *
 * Accepts either the Kaneo origin (`https://support.example.com`) or API URL
 * (`https://support.example.com/api`).
 */
export function createQuillsProxyRewrite(
  kaneoApiUrl: string,
  sourcePrefix = "/api/quills-public",
): NextProxyRewrite {
  const cleanApi = kaneoApiUrl.trim().replace(/\/+$/, "");
  const apiBase = cleanApi.endsWith("/api") ? cleanApi : `${cleanApi}/api`;
  const cleanSource = `/${sourcePrefix.replace(/^\/+|\/+$/g, "")}`;
  return {
    source: `${cleanSource}/:path*`,
    destination: `${apiBase}/quills-public/:path*`,
  };
}

/** Albus alias for `createQuillsProxyRewrite`. */
export const createAlbusProxyRewrite = createQuillsProxyRewrite;
