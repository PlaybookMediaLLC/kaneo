import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { assertProjectAccess } from "../project-access/assert-project-access";
import { resolveAssetBearerOrCookie } from "./authenticate-api-request";
import {
  hasActiveTaskShare,
  isLimitedCollaboratorMemberRole,
} from "./task-share-access";
import type { PermissionMap } from "./role-permissions";
import { validateWorkspaceAccess } from "./validate-workspace-access";
import { workspacePermissionGrants } from "./workspace-permission-grants";

type AssetAccessTarget = {
  workspaceId: string;
  projectId: string;
  taskId?: string | null;
  isPublic: boolean | null;
  /** Archived workspaces keep members out and stop sharing public assets. */
  workspaceArchived?: boolean;
  surface: string;
  createdBy?: string | null;
};

/** Only description assets belong to the public project representation. */
export function isPublicAsset(asset: AssetAccessTarget): boolean {
  return asset.isPublic === true && asset.surface === "description";
}

async function assertAssetScopeAccess(
  userId: string,
  asset: AssetAccessTarget,
  isDraft: boolean,
  isLimited: boolean,
): Promise<void> {
  if (!isLimited) {
    await assertProjectAccess(userId, asset.projectId);
    return;
  }
  const hasShare =
    !isDraft &&
    Boolean(asset.taskId) &&
    (await hasActiveTaskShare(userId, asset.workspaceId, asset.taskId!));
  if (!hasShare) {
    throw new HTTPException(404, { message: "Asset not found" });
  }
}

export async function authorizeAssetAccess(
  c: Context,
  asset: AssetAccessTarget,
): Promise<void> {
  if (isPublicAsset(asset)) {
    if (!asset.workspaceArchived) return;
    throw new HTTPException(404, { message: "Asset not found" });
  }

  const { userId, apiKeyId, apiKeyPermissions } =
    await resolveAssetBearerOrCookie(c);
  const access = await validateWorkspaceAccess(
    userId,
    asset.workspaceId,
    apiKeyId,
    { notFoundMessage: "Asset not found" },
  );
  const isDraft = asset.surface.startsWith("draft");
  if (isDraft && asset.createdBy !== userId) {
    throw new HTTPException(403, {
      message: "Staged uploads are private to their owner",
    });
  }

  const isLimited =
    !access.isInstanceAdmin && isLimitedCollaboratorMemberRole(access.role);
  await assertAssetScopeAccess(userId, asset, isDraft, isLimited);

  const grants = await workspacePermissionGrants(userId, {
    apiKeyPermissions,
    workspaceIds: [asset.workspaceId],
  });
  const permissions: PermissionMap = isLimited
    ? { shared_item: ["read"] }
    : { task: [isDraft ? "create" : "read"] };
  if (!grants.allows(asset.workspaceId, permissions)) {
    throw new HTTPException(403, { message: "Insufficient asset permissions" });
  }
}
