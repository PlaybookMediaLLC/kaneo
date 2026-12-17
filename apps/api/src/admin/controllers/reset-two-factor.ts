import { and, eq, like, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db, { schema } from "../../database";
import { deleteUserSessions } from "../../sessions/delete-user-sessions";
import { revokeSessionConnections } from "../../ws";
import { recordAdminAction } from "../audit/record-admin-action";
import type { AdminAuditRequest } from "../audit/admin-audit-request";
import { getUserAccess } from "../roles/get-instance-access";

export async function resetTwoFactor(userId: string, audit: AdminAuditRequest) {
  if (
    !audit.actorUserId ||
    userId === audit.actorUserId ||
    !(await getUserAccess(audit.actorUserId)).isAdmin
  ) {
    throw new HTTPException(403, {
      message:
        "Only an instance administrator can reset another user's two-factor authentication.",
    });
  }
  const revoked = await db.transaction(async (tx) => {
    const [user] = await tx
      .update(schema.userTable)
      .set({ twoFactorEnabled: false })
      .where(eq(schema.userTable.id, userId))
      .returning({ email: schema.userTable.email });
    if (!user) throw new HTTPException(404, { message: "User not found" });
    await tx
      .delete(schema.twoFactorTable)
      .where(eq(schema.twoFactorTable.userId, userId));
    const verification = schema.verificationTable;
    await tx
      .delete(verification)
      .where(
        and(
          eq(verification.value, userId),
          or(
            like(verification.identifier, "2fa-%"),
            like(verification.identifier, "trust-device-%"),
          ),
        ),
      );
    const sessions = await deleteUserSessions(tx, userId, {
      exceptSessionId: null,
    });
    await recordAdminAction(
      {
        ...audit,
        action: "user.two_factor_reset",
        targetType: "user",
        targetId: userId,
        targetLabel: user.email,
        metadata: { count: sessions.length },
      },
      tx,
    );
    return sessions;
  });
  await revokeSessionConnections(userId, revoked);
  return { revoked: revoked.length };
}
