import { syncLedger } from "../../database/quills/schema/sync-ledger";
import { fixture, type ContractEnv } from "../framework/contract";

async function seed(env: ContractEnv) {
  await env.scoped(env.a, async (db) => {
    await db.insert(syncLedger).values({
      hopKey: `auto:internal:${env.id("hop")}:post:1:v1`,
      eventId: "evt_00000000000000000000000000",
      entityType: "post",
      entityId: "post_1",
      entityVersion: "1",
      origin: "platform:task",
      direction: "internal",
      status: "applied",
    });
  });
  return {};
}

export const listQuillsSyncLedger = fixture({
  seed,
  valid: () => ({}),
});
