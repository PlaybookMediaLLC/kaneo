import { createHmac } from "node:crypto";
import { describe, expect, it } from "vite-plus/test";
import {
  FREE_SEAT_ROLES,
  isFreeSeatRole,
  parseInstanceRoles,
} from "../../packages/permissions/src/index";
import {
  ACTIVE_ENTITLEMENT_STATUSES,
  BILLABLE_SUBSCRIPTION_STATUSES,
  blocksNewCheckout,
  hasBillableSubscription,
  isSeatSyncEligible,
} from "../../apps/api/src/billing/subscription-state";
import {
  hashTrialEmail,
  normalizeTrialEmail,
} from "../../apps/api/src/billing/trial-identity";
import { verifyGiteaSignature } from "../../apps/api/src/plugins/gitea/utils/verify-signature";
import { escapeLikePattern } from "../../apps/api/src/search/like-pattern";
import { TASK_SHORT_ID_PATTERN } from "../../apps/api/src/search/task-short-id";
import { validateCustomFieldValue } from "../../apps/api/src/task/validate-task-fields";
import { resolveDuration } from "../../apps/api/src/time-entry/duration";
import { isDisallowedAddress } from "../../apps/api/src/utils/assert-public-destination";
import { hasInstanceAdminRole } from "../../apps/api/src/utils/instance-admin-role";
import {
  isStrictIsoDateString,
  validateAndParseDate,
  validateDateRange,
} from "../../apps/api/src/utils/validate-dates";
import { forAll } from "./property-engine";

const DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

describe("Property-based & boundary verification (INV-05, INV-12, INV-15, INV-16)", () => {
  it("accepts all valid calendar ISO dates and rejects all calendar rollovers", () => {
    forAll(
      (rng) => ({
        year: rng.int(1970, 2100),
        month: rng.int(1, 15),
        day: rng.int(0, 35),
      }),
      ({ year, month, day }) => {
        const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
        const maxDay =
          month >= 1 && month <= 12
            ? month === 2 && isLeapYear(year)
              ? 29
              : (DAYS_IN_MONTH[month] ?? 0)
            : 0;
        const expectedValid =
          month >= 1 && month <= 12 && day >= 1 && day <= maxDay;
        expect(isStrictIsoDateString(candidate)).toBe(expectedValid);
        if (!expectedValid) {
          expect(() => validateAndParseDate(candidate, "dueDate")).toThrow();
        } else {
          const parsed = validateAndParseDate(candidate, "dueDate");
          expect(parsed.getUTCFullYear()).toBe(year);
          expect(parsed.getUTCMonth()).toBe(month - 1);
          expect(parsed.getUTCDate()).toBe(day);
        }
      },
      { seed: 101, iterations: 400 },
    );

    // Explicit century & leap-year boundaries
    expect(isStrictIsoDateString("2000-02-29")).toBe(true);
    expect(isStrictIsoDateString("2024-02-29")).toBe(true);
    expect(isStrictIsoDateString("1900-02-29")).toBe(false);
    expect(isStrictIsoDateString("2100-02-29")).toBe(false);
    expect(isStrictIsoDateString("2025-02-29")).toBe(false);
    expect(isStrictIsoDateString("2025-02-31")).toBe(false);
    expect(isStrictIsoDateString("2025-04-31T12:00:00Z")).toBe(false);
    expect(isStrictIsoDateString("2025-03-09T02:30:00-08:00")).toBe(true);
    expect(isStrictIsoDateString("2025-01-15T23:59:59+23:59")).toBe(true);
    expect(isStrictIsoDateString("2025-01-15T24:00:00Z")).toBe(false);
    expect(isStrictIsoDateString("2025-01-15T12:60:00Z")).toBe(false);
    expect(isStrictIsoDateString("2025-01-15T12:00:60Z")).toBe(false);
    expect(isStrictIsoDateString("2025-01-15T12:00:00+24:00")).toBe(false);
    expect(isStrictIsoDateString("2025-01-15T12:00:00+00:60")).toBe(false);
    expect(() => validateAndParseDate("   ", "dueDate")).toThrow();
    expect(() => validateAndParseDate("not-a-date", "dueDate")).toThrow();
  });

  it("enforces startDate <= dueDate across generated timestamp pairs", () => {
    forAll(
      (rng) => {
        const a = rng.int(0, 2_000_000_000) * 1000;
        const b = rng.int(0, 2_000_000_000) * 1000;
        return { start: new Date(a), due: new Date(b) };
      },
      ({ start, due }) => {
        if (start.getTime() > due.getTime()) {
          expect(() => validateDateRange(start, due)).toThrow();
        } else {
          expect(() => validateDateRange(start, due)).not.toThrow();
        }
      },
      { seed: 102, iterations: 250 },
    );
  });

  it("preserves resolveDuration boundaries (null open, 0s, int32 max, reversed rejection)", () => {
    const MAX_INT32 = 2_147_483_647;
    expect(resolveDuration(new Date(1000), undefined)).toBeNull();
    expect(resolveDuration(new Date(5000), new Date(5000))).toBe(0);
    expect(resolveDuration(new Date(0), new Date(MAX_INT32 * 1000))).toBe(
      MAX_INT32,
    );
    expect(() =>
      resolveDuration(new Date(0), new Date((MAX_INT32 + 1) * 1000)),
    ).toThrow();

    forAll(
      (rng) => {
        const startMs = rng.int(0, 1_000_000_000);
        const deltaMs = rng.int(-500_000, 1_000_000);
        return { startMs, endMs: startMs + deltaMs };
      },
      ({ startMs, endMs }) => {
        if (endMs < startMs) {
          expect(() =>
            resolveDuration(new Date(startMs), new Date(endMs)),
          ).toThrow();
        } else {
          const sec = resolveDuration(new Date(startMs), new Date(endMs));
          expect(sec).toBe(Math.floor((endMs - startMs) / 1000));
          expect(Number.isInteger(sec)).toBe(true);
        }
      },
      { seed: 103, iterations: 300 },
    );
  });

  it("maintains billing subscription state invariants across all combinations", () => {
    const statuses = [
      null,
      "active",
      "trialing",
      "past_due",
      "scheduled_cancel",
      "canceled",
      "expired",
      "paused",
      "unknown",
    ];
    const plans = [null, "personal", "team"];
    const ids = [null, "sub_123"];
    const prodIds = [null, "prod_team"];

    for (const status of statuses) {
      for (const plan of plans) {
        for (const creemSubscriptionId of ids) {
          for (const creemProductId of prodIds) {
            const state = {
              creemSubscriptionId,
              creemProductId,
              plan,
              status,
            };
            const billable = hasBillableSubscription(state);
            const blocks = blocksNewCheckout(state);
            const syncable = isSeatSyncEligible(state);

            // Every billable status must also be an active entitlement and block new checkout
            if (billable) {
              expect(ACTIVE_ENTITLEMENT_STATUSES.has(status!)).toBe(true);
              expect(blocks).toBe(true);
            }
            // Every seat-syncable state must be billable and on the team plan
            if (syncable) {
              expect(billable).toBe(true);
              expect(plan).toBe("team");
              expect(BILLABLE_SUBSCRIPTION_STATUSES.has(status!)).toBe(true);
            }
          }
        }
      }
    }
  });

  it("normalizes trial emails idempotently regardless of case, whitespace, or +tags", () => {
    const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789._-";
    forAll(
      (rng) => ({
        local: rng.string(alphabet, 1, 12),
        tag: rng.string(alphabet, 1, 8),
        domain: `${rng.string("abcdefghijklmnopqrstuvwxyz", 2, 10)}.example`,
      }),
      ({ local, tag, domain }) => {
        const plain = `${local}@${domain}`;
        const tagged = `  ${local.toUpperCase()}+${tag}@${domain.toUpperCase()}  `;
        expect(normalizeTrialEmail(tagged)).toBe(normalizeTrialEmail(plain));
        expect(hashTrialEmail(tagged)).toBe(hashTrialEmail(plain));
        expect(normalizeTrialEmail(normalizeTrialEmail(tagged))).toBe(
          normalizeTrialEmail(tagged),
        );
      },
      { seed: 104, iterations: 250 },
    );
  });

  it("escapes all SQL LIKE metacharacters idempotently in search queries", () => {
    const alphabet = "abc123%_\\/'\"- 日本語";
    forAll(
      (rng) => rng.string(alphabet, 0, 40),
      (input) => {
        const escaped = escapeLikePattern(input);
        // No unescaped % or _ may remain
        let i = 0;
        while (i < escaped.length) {
          if (escaped[i] === "\\") {
            i += 2;
            continue;
          }
          expect(escaped[i]).not.toBe("%");
          expect(escaped[i]).not.toBe("_");
          i += 1;
        }
      },
      { seed: 105, iterations: 300 },
    );
    expect("KAN-42".match(TASK_SHORT_ID_PATTERN)?.[1]).toBe("KAN");
    expect("П-7".normalize("NFKC").match(TASK_SHORT_ID_PATTERN)?.[2]).toBe("7");
  });

  it("validates custom field numbers, booleans, dates, and choices consistently", () => {
    expect(
      validateCustomFieldValue("Infinity", "number", "Score"),
    ).not.toBeNull();
    expect(
      validateCustomFieldValue("-Infinity", "number", "Score"),
    ).not.toBeNull();
    expect(validateCustomFieldValue("NaN", "number", "Score")).not.toBeNull();
    expect(validateCustomFieldValue("42.5", "number", "Score")).toBeNull();
    expect(
      validateCustomFieldValue("2025-02-31", "date", "Launch"),
    ).not.toBeNull();
    expect(
      validateCustomFieldValue("2025-01-15T24:00:00Z", "date", "Launch"),
    ).not.toBeNull();
    expect(validateCustomFieldValue("2025-02-28", "date", "Launch")).toBeNull();
    expect(
      validateCustomFieldValue("2025-02-28T12:30:45.123456Z", "date", "Launch"),
    ).toBeNull();
    expect(
      validateCustomFieldValue("not-a-date", "date", "Launch"),
    ).not.toBeNull();
  });

  it("blocks all private, loopback, link-local, CGNAT, multicast, and reserved IPv4 addresses", () => {
    forAll(
      (rng) => [
        rng.int(0, 255),
        rng.int(0, 255),
        rng.int(0, 255),
        rng.int(0, 255),
      ],
      ([a, b, c, d]) => {
        const ip = `${a}.${b}.${c}.${d}`;
        const expectedBlocked =
          a === 0 ||
          a === 10 ||
          a === 127 ||
          (a === 100 && b >= 64 && b <= 127) ||
          (a === 169 && b === 254) ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 0 && c === 0) ||
          (a === 192 && b === 168) ||
          (a === 198 && (b === 18 || b === 19)) ||
          a >= 224;
        expect(isDisallowedAddress(ip)).toBe(expectedBlocked);
      },
      { seed: 106, iterations: 500 },
    );
  });

  it("accepts only exact 64-hex HMAC signatures in verifyGiteaSignature", () => {
    const alphabet = "abcdef0123456789xyz!@# ";
    forAll(
      (rng) => ({
        payload: rng.string(alphabet, 0, 80),
        secret: rng.string(alphabet, 1, 32),
        suffix: rng.string("gxyz!@#", 1, 6),
      }),
      ({ payload, secret, suffix }) => {
        const digest = createHmac("sha256", secret)
          .update(payload)
          .digest("hex");
        expect(verifyGiteaSignature(payload, secret, digest)).toBe(true);
        expect(verifyGiteaSignature(payload, secret, `sha256=${digest}`)).toBe(
          true,
        );
        // Trailing non-hex garbage MUST be rejected
        expect(
          verifyGiteaSignature(payload, secret, `${digest}${suffix}`),
        ).toBe(false);
        // Truncated signature MUST be rejected
        expect(verifyGiteaSignature(payload, secret, digest.slice(0, 62))).toBe(
          false,
        );
      },
      { seed: 107, iterations: 200 },
    );
  });

  it("handles multi-role strings consistently for instance admins and free-seat roles", () => {
    for (const role of FREE_SEAT_ROLES) {
      expect(isFreeSeatRole(role)).toBe(true);
      expect(isFreeSeatRole(` ${role.toUpperCase()} `)).toBe(true);
    }
    expect(isFreeSeatRole("member")).toBe(false);
    expect(isFreeSeatRole("owner")).toBe(false);

    expect(hasInstanceAdminRole("admin")).toBe(true);
    expect(hasInstanceAdminRole("user,admin")).toBe(true);
    expect(hasInstanceAdminRole("admin,user")).toBe(true);
    expect(hasInstanceAdminRole("superadmin")).toBe(false);
    expect(hasInstanceAdminRole("user")).toBe(false);
    expect(parseInstanceRoles("user,admin")).toEqual(["user", "admin"]);
  });
});
