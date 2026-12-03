import { randomUUID } from "node:crypto";
import type { PrincipalId } from "@kaneo/ids";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { principal, settings } from "../../../database/quills/schema/auth";
import * as kaneo from "../../../database/schema";

let testPool: Pool | null = null;
export function getMailboxTestPool(): Pool {
  if (!testPool) {
    testPool = new Pool({
      connectionString:
        process.env.QUILLS_TEST_DATABASE_URL ?? process.env.DATABASE_URL,
      max: 4,
    });
  }
  return testPool;
}

function getTestDb() {
  return drizzle(getMailboxTestPool(), { schema: kaneo });
}

export async function seedMailboxTestWorkspace(): Promise<{
  workspaceId: string;
  ownerUserId: string;
  memberUserId: string;
  ownerPrincipalId: PrincipalId;
  memberPrincipalId: PrincipalId;
}> {
  const db = getTestDb();
  const tag = randomUUID().slice(0, 8);
  const workspaceId = `mbxws_${tag}`;
  const ownerUserId = `mbxown_${tag}`;
  const memberUserId = `mbxmem_${tag}`;

  await db.insert(kaneo.userTable).values([
    { id: ownerUserId, name: "Owner", email: `${ownerUserId}@example.test` },
    { id: memberUserId, name: "Member", email: `${memberUserId}@example.test` },
  ]);
  await db.insert(kaneo.workspaceTable).values({
    id: workspaceId,
    name: workspaceId,
    slug: workspaceId,
    createdAt: new Date(),
  });
  await db.insert(kaneo.workspaceUserTable).values([
    {
      workspaceId,
      userId: ownerUserId,
      role: "owner",
      joinedAt: new Date(),
    },
    {
      workspaceId,
      userId: memberUserId,
      role: "member",
      joinedAt: new Date(),
    },
  ]);

  const { ownerPrincipalId, memberPrincipalId } =
    await withQuillsSystemWorkspace(workspaceId, async (tx) => {
      await tx
        .insert(settings)
        .values({ name: workspaceId, slug: workspaceId, createdAt: new Date() })
        .onConflictDoNothing();
      const ensurePrincipal = async (
        kaneoUserId: string,
        role: "owner" | "member",
        displayName: string,
      ) => {
        await tx
          .insert(principal)
          .values({
            kaneoUserId,
            role,
            type: "user",
            displayName,
            createdAt: new Date(),
          })
          .onConflictDoNothing();
        const [row] = await tx
          .select({ id: principal.id })
          .from(principal)
          .where(eq(principal.kaneoUserId, kaneoUserId))
          .limit(1);
        return row!.id;
      };
      return {
        ownerPrincipalId: await ensurePrincipal(ownerUserId, "owner", "Owner"),
        memberPrincipalId: await ensurePrincipal(
          memberUserId,
          "member",
          "Member",
        ),
      };
    });

  return {
    workspaceId,
    ownerUserId,
    memberUserId,
    ownerPrincipalId,
    memberPrincipalId,
  };
}

export async function cleanMailboxTestWorkspace(workspaceId: string) {
  await getTestDb()
    .delete(kaneo.workspaceTable)
    .where(eq(kaneo.workspaceTable.id, workspaceId));
}
