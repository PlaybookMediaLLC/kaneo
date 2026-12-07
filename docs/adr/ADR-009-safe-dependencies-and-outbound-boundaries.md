# ADR-009: Safe Dependencies & Outbound Boundaries

## Architectural Law

All outbound network requests, inbound webhook signature verifications, uploaded/fetched payloads, and third-party dependencies MUST fail closed against SSRF, credential leakage, signature forgery, resource exhaustion, and known CVE regressions:

1. **Outbound SSRF & DNS rebinding protection**:
   - Every user-configurable or integration-driven outbound HTTP(S) call MUST validate targets through `apps/api/src/utils/assert-public-destination.ts` (`assertPublicDestination`, `isDisallowedAddress`) and pinned DNS lookup (`apps/api/src/import/destination-lookup.ts`, `apps/api/src/utils/outbound-request.ts`).
   - DNS resolution MUST query both IPv4 and IPv6 (`family: 0`, `all: true`, `verbatim: true`) and reject the destination if **any** resolved address is non-routable (RFC 1918, loopback, link-local, CGNAT `100.64.0.0/10`, multicast/reserved `>= 224.0.0.0`, IPv6 `::`, `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, or mapped/transition IPv4-in-IPv6 prefixes such as `::ffff:`, 6to4, NAT64, Teredo).
   - Redirects (`apps/api/src/import/guarded-fetch.ts`) MUST re-validate every hop and strip credentials (`Authorization`, `Cookie`, provider tokens) whenever origin changes — allowing `http:` -> `https:` credential preservation ONLY when hostname matches and both ports are default (`port === ""`).
2. **Strict HMAC webhook verification**:
   - Inbound webhook verifiers (e.g., `apps/api/src/plugins/gitea/utils/verify-signature.ts`, GitHub, GitLab, Creem, Tangled) MUST validate exact hex digest format/length (`/^[\da-f]{64}$/i`) before decoding and compare using `crypto.timingSafeEqual` with zero non-constant-time fallback.
3. **Bounded request & response bodies**:
   - Upload and webhook handlers MUST bound payload sizes (`apps/api/src/utils/bounded-request-body.ts`, `local-driver.ts` `Content-Length` + byte-length checks, `apps/api/src/utils/bounded-github-fetch.ts`) before buffering into memory.
4. **CVE dependency regression locks**:
   - High-severity patched dependency floors MUST be locked by automated tests in `scripts/security/dependency-*.test.mjs` so lockfile updates cannot silently reintroduce vulnerable versions.

## Why It Exists

Outbound fetchers, webhook verifiers, and transitive dependencies sit directly on Kaneo's untrusted-input perimeter:

- `assert-public-destination.ts` previously missed IPv4 multicast/reserved ranges (`>= 224`) and IPv6 multicast (`ff::/8`), while `destination-lookup.ts` passed single-family DNS options instead of `family: 0`, permitting dual-stack SSRF bypasses (`INC-010`).
- `guarded-fetch.ts` preserved credentials on `http:` -> `https:` redirects without verifying empty/default ports, risking credential leakage to non-default services on the same host (`INC-010`).
- `plugins/gitea/utils/verify-signature.ts` decoded unvalidated strings with `Buffer.from(provided, "hex")` (which silently truncates at the first non-hex character) and fell back to `provided === expected` in `catch` (`INC-010`).
- `local-driver.ts` buffered request bodies before checking `Content-Length` against `payload.maxBytes` (`INC-009`).

## What Violates It

- Calling bare `fetch()` against a user-supplied, webhook, import, or integration URL without `assertPublicDestination` / `guarded-fetch` / `outbound-request`.
- Calling `dns.lookup` with a restricted `family` instead of `family: 0` when validating dual-stack hosts.
- Forwarding `Authorization` or secret headers across cross-origin or cross-port redirects.
- Comparing HMAC signatures with `===`, omitting strict hex-length validation before `Buffer.from(..., "hex")`, or catching errors into a non-constant-time fallback.
- Reading `await c.req.arrayBuffer()` / `await c.req.text()` on upload/webhook routes without an upfront size bound.
- Downgrading a CVE-locked dependency or deleting a `scripts/security/dependency-*.test.mjs` guard.

## Mechanical Enforcement

- `scripts/verification/architecture-check.mjs`:
  - `safe-hmac-comparison` — flags non-constant-time webhook signature verification patterns and missing hex validation before `Buffer.from(..., "hex")`.
  - `safe-outbound-ssrf-boundary` — ensures outbound import/webhook modules route through `assertPublicDestination`, `outbound-request`, or `guarded-fetch`.
- `scripts/security/dependency-*.test.mjs` (`pnpm test:security:dependencies`, run in `.github/workflows/ci.yml` and `pnpm ship-check`): locks minimum safe versions for `deepmerge`, `glob`, `katex`, `markdown`, `node-forge`, `node-server`, `seroval`, `zod`, and `zod3`.
- `.github/workflows/ci.yml`: runs `tests/e2e` dependency security check, TruffleHog secret scanning, and `scripts/security/*.test.mjs`.

## Verification Tests

- `tests/api/utils/assert-public-destination.test.ts`
- `apps/api/src/import/destination-lookup.test.ts`, `apps/api/src/import/guarded-fetch.test.ts`
- `tests/api/utils/outbound-request.test.ts`, `tests/api/utils/sensitive-outbound.test.ts`, `apps/api/src/utils/pinned-outbound.test.ts`
- `apps/api/src/plugins/tangled/utils/verify-signature.test.ts` and `tests/api/gitea-integration/`
- `scripts/security/dependency-*.test.mjs`, `scripts/security/file-secrets.test.mjs`, `scripts/security/workflows.test.mjs`

## How an Intentional Architectural Change Is Authorized

1. Any private-network exemption for self-hosted deployments MUST remain strictly opt-in via documented operator configuration (`KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS`), never enabled by default.
2. Any change to redirect credential rules, DNS lookup policy, or HMAC verification MUST be documented in this ADR with threat analysis and negative security tests proving no bypass is introduced.
3. Obtain CODEOWNERS approval on `docs/adr/`, `scripts/security/`, and `scripts/verification/`.
