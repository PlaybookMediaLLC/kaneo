import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { HTTPException } from "hono/http-exception";
import { getDatabasePool } from "../../../database";
import { userTable, workspaceUserTable } from "../../../database/schema";

export async function loadCanonicalWorkspaceMembers(
  workspaceId: string,
  actorKaneoUserId?: string | null,
) {
  const platformDb = drizzle(getDatabasePool());
  const rows = await platformDb
    .select({
      id: userTable.id,
      name: userTable.name,
      image: userTable.image,
    })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(userTable.id, workspaceUserTable.userId))
    .where(eq(workspaceUserTable.workspaceId, workspaceId))
    .limit(500);
  const members = rows.map((r) => ({
    id: r.id,
    name: r.name || "Member",
    image: r.image ?? null,
  }));
  if (actorKaneoUserId && !members.some((m) => m.id === actorKaneoUserId)) {
    const [actorUser] = await platformDb
      .select({
        id: userTable.id,
        name: userTable.name,
        image: userTable.image,
      })
      .from(userTable)
      .where(eq(userTable.id, actorKaneoUserId))
      .limit(1);
    if (actorUser) {
      members.push({
        id: actorUser.id,
        name: actorUser.name || "Admin",
        image: actorUser.image ?? null,
      });
    }
  }
  return members;
}

const CLIENT_ARCHIVE_ERROR_RE =
  /invalid workspace zip|unsupported workspace zip|invalid table name|explicit mapping|unsupported public number|unknown table|unknown column|invalid page view|corrupt zip|zip archive|invalid zip|malformed|unexpected end of/i;

export function mapFullImportError(err: unknown): never {
  if (err instanceof HTTPException) throw err;
  const msg = err instanceof Error ? err.message : "";
  if (/must be empty|already has customer/i.test(msg)) {
    throw new HTTPException(409, {
      message: "Target workspace must be empty before importing an archive.",
    });
  }
  if (/outside target workspace/i.test(msg)) {
    throw new HTTPException(400, {
      message: "Archive contains disallowed storage references.",
    });
  }
  if (
    err instanceof SyntaxError ||
    (err instanceof Error && err.name === "ZodError") ||
    CLIENT_ARCHIVE_ERROR_RE.test(msg)
  ) {
    throw new HTTPException(400, {
      message: "Invalid or unsupported workspace ZIP archive.",
    });
  }
  throw err;
}
