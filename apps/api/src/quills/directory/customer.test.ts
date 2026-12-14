import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vite-plus/test";
import { loadCustomer, person, toPerson, type Db } from "./customer";

function makeCustomerDb(rows: unknown[]) {
  const calls = {
    leftJoin: 0,
    innerJoin: 0,
    forCalls: [] as Array<{ mode: string; opts?: unknown }>,
  };
  const terminal = () =>
    Object.assign(Promise.resolve(rows), {
      for: vi.fn((mode: string, opts?: unknown) => {
        calls.forCalls.push({ mode, opts });
        return Promise.resolve(rows);
      }),
    });
  const chain = {
    from: vi.fn(() => chain),
    leftJoin: vi.fn(() => {
      calls.leftJoin += 1;
      return chain;
    }),
    innerJoin: vi.fn(() => {
      calls.innerJoin += 1;
      return chain;
    }),
    where: vi.fn(() => chain),
    limit: vi.fn(() => terminal()),
  };
  const db = { select: vi.fn(() => chain) } as unknown as Db;
  return { db, calls };
}

describe("loadCustomer & toPerson for userless voice/channel principals", () => {
  it("loads an inbound voice caller principal without a quills.user row via leftJoin", async () => {
    const joinedAt = new Date("2026-12-14T15:00:00.000Z");
    const voiceRow = {
      principalId: "principal_01m9v3hexje05sqxsqhwhwgatz",
      userId: null,
      type: "anonymous",
      name: null,
      displayName: "+14155550148",
      email: null,
      contactEmail: null,
      image: null,
      avatarUrl: "https://cdn.example.com/voice-avatar.png",
      emailVerified: null,
      country: null,
      locale: null,
      externalId: null,
      metadata: null,
      companyId: null,
      blockedAt: null,
      joinedAt,
      postCount: 0,
      commentCount: 0,
      voteCount: 0,
    };

    const { db, calls } = makeCustomerDb([voiceRow]);
    const loaded = await loadCustomer(db, voiceRow.principalId);

    expect(calls.leftJoin).toBe(1);
    expect(calls.innerJoin).toBe(0);
    expect(loaded.principalId).toBe(voiceRow.principalId);
    expect(loaded.userId).toBeNull();

    const dto = toPerson(loaded);
    expect(dto).toEqual({
      principalId: voiceRow.principalId,
      userId: null,
      name: "+14155550148",
      email: null,
      contactEmail: null,
      image: "https://cdn.example.com/voice-avatar.png",
      emailVerified: false,
      isLead: true,
      country: null,
      locale: null,
      externalId: null,
      attributes: [],
      companyId: null,
      blockedAt: null,
      joinedAt,
      postCount: 0,
      commentCount: 0,
      voteCount: 0,
    });
    expect(person.safeParse(dto).success).toBe(true);
  });

  it("locks only the principal table (FOR UPDATE OF principal) when lock=true on a leftJoin", async () => {
    const { db, calls } = makeCustomerDb([
      {
        principalId: "principal_01m9v3hexje05sqxsqhwhwgat1",
        userId: null,
        type: "anonymous",
        name: null,
        displayName: null,
        email: null,
        contactEmail: "caller@example.com",
        image: null,
        avatarUrl: null,
        emailVerified: null,
        country: null,
        locale: null,
        externalId: null,
        metadata: null,
        companyId: null,
        blockedAt: null,
        joinedAt: new Date("2026-12-14T15:05:00.000Z"),
        postCount: 0,
        commentCount: 0,
        voteCount: 0,
      },
    ]);

    const loaded = await loadCustomer(
      db,
      "principal_01m9v3hexje05sqxsqhwhwgat1",
      true,
    );
    expect(calls.forCalls).toHaveLength(1);
    expect(calls.forCalls[0]?.mode).toBe("update");
    expect(calls.forCalls[0]?.opts).toBeDefined();
    expect(toPerson(loaded).name).toBe("Visitor");
    expect(toPerson(loaded).contactEmail).toBe("caller@example.com");
  });

  it("throws 404 when no customer principal matches", async () => {
    const { db } = makeCustomerDb([]);
    await expect(
      loadCustomer(db, "principal_01m9v3hexje05sqxsqhwhwg999"),
    ).rejects.toThrowError(HTTPException);
    await expect(
      loadCustomer(db, "principal_01m9v3hexje05sqxsqhwhwg999"),
    ).rejects.toMatchObject({ status: 404 });
  });
});
