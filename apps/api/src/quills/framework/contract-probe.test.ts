import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { z } from "../../openapi";
import { badInputs, outboxIssues, responseIssues } from "./contract-probe";
import type { AnyQuillsRoute } from "./define-route";

const query = vi.hoisted(() => vi.fn());
vi.mock("./contract-world", () => ({
  env: { a: "workspace-a" },
  fingerprintSql: { domain: "domain fingerprint" },
  pool: { query },
  users: { limited: "actor" },
}));
const route: AnyQuillsRoute = {
  method: "post",
  path: "/probe",
  operationId: "probe",
  summary: "Probe",
  action: "update",
  response: z.object({}),
  responseDescription: "Probe",
  handler: async () => ({}),
  event: () => ({
    type: "board.project_linked",
    entityType: "board",
    entityId: "board-a",
  }),
};
beforeEach(() => vi.resetAllMocks());

describe("contract probes", () => {
  it("only rejects an omitted body when fields are required", () => {
    const input = { body: { ttlDays: 30 } };
    expect(
      badInputs(
        { ...route, body: z.object({ ttlDays: z.number().default(30) }) },
        input,
      ),
    ).toEqual([{ body: "not an object" }]);
    expect(
      badInputs({ ...route, body: z.object({ ttlDays: z.number() }) }, input),
    ).toEqual([{ body: "not an object" }, { body: undefined }]);
  });
  it("allows declared string maps while rejecting arbitrary maps and secret keys", () => {
    const response = z.object({
      payload: z.record(z.string().max(100), z.string().max(500)),
    });
    const issues = (payload: unknown, schema = response) =>
      responseIssues(
        { ...route, response: schema },
        {
          status: 200,
          body: { payload },
          type: "application/json",
          location: null,
        },
      );
    expect(issues({ status: "open" })).toEqual([]);
    expect(issues({ status: "x".repeat(501) })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          detail: "$.payload is not a valid string map",
        }),
      ]),
    );
    expect(issues({ token: "private" })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          detail: "the response has a key named token",
        }),
      ]),
    );
    expect(
      responseIssues(
        {
          ...route,
          response: z.object({ payload: z.record(z.string(), z.unknown()) }),
        },
        {
          status: 200,
          body: { payload: { nested: {} } },
          type: "application/json",
          location: null,
        },
      ),
    ).toEqual([
      expect.objectContaining({
        detail: "$.payload is not a closed object schema",
      }),
    ]);
  });
  it("requires a canonical event job even when a direct job exists", async () => {
    query.mockResolvedValue({
      rows: [
        {
          events: 1,
          matchingEvents: 1,
          audit: 1,
          matchingAudit: 1,
          jobs: 1,
          eventJobs: 0,
        },
      ],
    });
    expect(await outboxIssues(route, {}, {}, "2026-01-01", "before")).toEqual([
      "expected 1 event jobs, found 0",
    ]);
    expect(query.mock.calls[0]![0]).toContain("queue='quills.event'");
    query.mockResolvedValue({
      rows: [
        {
          events: 1,
          matchingEvents: 1,
          audit: 1,
          matchingAudit: 1,
          jobs: 2,
          eventJobs: 1,
        },
      ],
    });
    expect(await outboxIssues(route, {}, {}, "2026-01-01", "before")).toEqual(
      [],
    );
  });
  it("still rejects every outbox job on reads and event-free routes", async () => {
    query.mockResolvedValue({
      rows: [{ events: 0, audit: 0, jobs: 1, eventJobs: 0 }],
    });
    expect(
      await outboxIssues(
        { ...route, method: "get" },
        {},
        {},
        "2026-01-01",
        "before",
      ),
    ).toEqual(["a read wrote rows"]);
    expect(
      await outboxIssues(
        { ...route, event: { none: "No event" } },
        {},
        {},
        "2026-01-01",
        "before",
      ),
    ).toEqual(["a route without an event wrote an outbox row"]);
  });
  it("expects an audited read's change and no domain row", async () => {
    const audited: AnyQuillsRoute = {
      ...route,
      method: "get",
      event: undefined,
      auditRead: route.event as AnyQuillsRoute["auditRead"],
    };
    const counts = {
      rows: [
        {
          events: 1,
          matchingEvents: 1,
          audit: 1,
          matchingAudit: 1,
          jobs: 1,
          eventJobs: 1,
        },
      ],
    };
    const domain = (h: string) => ({ rows: [{ h }] });
    query.mockResolvedValueOnce(counts).mockResolvedValueOnce(domain("before"));
    expect(await outboxIssues(audited, {}, {}, "2026-01-01", "before")).toEqual(
      [],
    );
    query.mockResolvedValueOnce(counts).mockResolvedValueOnce(domain("after"));
    expect(await outboxIssues(audited, {}, {}, "2026-01-01", "before")).toEqual(
      ["a read wrote rows"],
    );
    query
      .mockResolvedValueOnce({ rows: [{ events: 0, audit: 0, jobs: 0 }] })
      .mockResolvedValueOnce(domain("before"));
    expect(
      await outboxIssues(
        { ...audited, auditRead: () => false },
        {},
        {},
        "2026-01-01",
        "before",
      ),
    ).toEqual(["the audited read recorded no audit event"]);
  });
  it("parses raw form-encoded bodies when formBody is enabled", async () => {
    query.mockResolvedValue({
      rows: [
        {
          events: 1,
          matchingEvents: 1,
          audit: 1,
          matchingAudit: 1,
          jobs: 1,
          eventJobs: 1,
        },
      ],
    });
    const formRoute: AnyQuillsRoute = {
      ...route,
      audience: "signed",
      formBody: true,
      body: z.object({ CallSid: z.string() }),
      event: ({ body }: { body: { CallSid: string } }) => ({
        type: "voice_call.updated",
        entityType: "voice_call",
        entityId: body.CallSid,
      }),
    };
    expect(
      await outboxIssues(
        formRoute,
        { raw: "CallSid=CA12345&From=%2B14155550123" },
        "<Response/>",
        "2026-01-01",
        "before",
        { principalId: null },
      ),
    ).toEqual([]);
    expect(query.mock.calls[0]![1]).toContain("CA12345");
  });
});
