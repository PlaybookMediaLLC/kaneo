import { Resolver } from "node:dns/promises";
import type {
  SendingDomainDnsRecord,
  SendingDomainRecordCheck,
} from "../../../database/quills/schema/channel-accounts";
export { buildInitialSendingDomainRecords } from "../../support/sending-domain-helpers";

const ANSWERED = new Set(["ENOTFOUND", "ENODATA"]);

export interface DnsLookupAdapter {
  resolveTxt(host: string): Promise<string[][]>;
  resolveCname(host: string): Promise<string[]>;
  resolveMx(
    host: string,
  ): Promise<Array<{ exchange: string; priority: number }>>;
}

export function defaultDnsAdapter(): {
  adapter: DnsLookupAdapter;
  cancel: () => void;
} {
  const resolver = new Resolver({ timeout: 2000, tries: 2 });
  return {
    adapter: {
      resolveTxt: (host) => resolver.resolveTxt(host),
      resolveCname: (host) => resolver.resolveCname(host),
      resolveMx: (host) => resolver.resolveMx(host),
    },
    cancel: () => resolver.cancel(),
  };
}

const normHost = (value: string) =>
  value.trim().toLowerCase().replace(/\.+$/, "");

async function checkTxtRecord(
  dns: DnsLookupAdapter,
  domain: string,
  record: SendingDomainDnsRecord,
  nowIso: string,
): Promise<{ check: SendingDomainRecordCheck; answered: boolean }> {
  const expected = record.value.trim();
  const matches = (txt: string) =>
    expected === "v=spf1" || expected === "v=DKIM1"
      ? txt.toLowerCase().includes(expected.toLowerCase())
      : txt === expected;
  try {
    const rows = await dns.resolveTxt(record.host);
    const joined = rows.map((chunks) => chunks.join("").trim());
    if (joined.some(matches))
      return { check: { state: "found", checkedAt: nowIso }, answered: true };
    return {
      check: {
        state: "mismatch",
        seen: joined[0]?.slice(0, 200),
        checkedAt: nowIso,
      },
      answered: true,
    };
  } catch (error) {
    if (!ANSWERED.has((error as NodeJS.ErrnoException).code ?? "")) {
      return {
        check: { state: "missing", checkedAt: nowIso },
        answered: false,
      };
    }
    const doubled = `${record.host}.${domain}`;
    try {
      const alt = await dns.resolveTxt(doubled);
      if (alt.map((c) => c.join("").trim()).some(matches)) {
        return {
          check: {
            state: "missing",
            reason: "doubled-name",
            checkedAt: nowIso,
          },
          answered: true,
        };
      }
    } catch {
      // ignore fallback miss
    }
    return { check: { state: "missing", checkedAt: nowIso }, answered: true };
  }
}

async function checkCnameOrMxRecord(
  dns: DnsLookupAdapter,
  record: SendingDomainDnsRecord,
  nowIso: string,
): Promise<{ check: SendingDomainRecordCheck; answered: boolean }> {
  const expected = normHost(record.value);
  try {
    const hosts =
      record.type === "CNAME"
        ? (await dns.resolveCname(record.host)).map(normHost)
        : (await dns.resolveMx(record.host)).map((m) => normHost(m.exchange));
    const found = hosts.includes(expected);
    return {
      check: {
        state: found ? "found" : "mismatch",
        ...(found ? {} : { seen: hosts[0] }),
        checkedAt: nowIso,
      },
      answered: true,
    };
  } catch (error) {
    return {
      check: { state: "missing", checkedAt: nowIso },
      answered: ANSWERED.has((error as NodeJS.ErrnoException).code ?? ""),
    };
  }
}

export async function verifySendingDomainRecords(
  domain: string,
  records: SendingDomainDnsRecord[],
  dns: DnsLookupAdapter,
): Promise<{
  records: SendingDomainDnsRecord[];
  allFound: boolean;
  anyUnanswered: boolean;
  ownershipFound: boolean;
}> {
  const nowIso = new Date().toISOString();
  const checked: SendingDomainDnsRecord[] = [];
  let allFound = records.length > 0;
  let anyUnanswered = false;
  let ownershipFound = false;

  for (const record of records) {
    const result =
      record.type === "TXT"
        ? await checkTxtRecord(dns, domain, record, nowIso)
        : await checkCnameOrMxRecord(dns, record, nowIso);
    checked.push({ ...record, check: result.check });
    if (!result.answered) anyUnanswered = true;
    if (result.check.state !== "found") allFound = false;
    if (record.purpose === "ownership" && result.check.state === "found") {
      ownershipFound = true;
    }
  }
  return { records: checked, allFound, anyUnanswered, ownershipFound };
}
