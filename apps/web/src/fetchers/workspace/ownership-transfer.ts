import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type OwnershipTransferParty = {
  id: string;
  name: string;
  email: string;
};

export type OwnershipTransferRecord = {
  id: string;
  workspaceId: string;
  fromUserId: string | null;
  toUserId: string | null;
  fromUser: OwnershipTransferParty | null;
  toUser: OwnershipTransferParty | null;
  status: "pending" | "accepted" | "declined" | "canceled" | "expired";
  revokeOldOwnerTokens: boolean;
  expiresAt: string;
  createdAt: string;
  resolvedAt: string | null;
};

export type OwnershipTransferApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  createdAt: string;
  lastRequest: string | null;
  expiresAt: string | null;
};

export type GetOwnershipTransferResponse = {
  transfer: OwnershipTransferRecord | null;
  activeApiKeys?: OwnershipTransferApiKey[];
  confirmUrl?: string;
};

export type InitiateOwnershipTransferResponse = {
  transfer: OwnershipTransferRecord;
  emailSent: boolean;
  confirmUrl: string;
};

export type ConfirmOwnershipTransferResponse = {
  transfer: OwnershipTransferRecord;
  revokedKeyCount: number;
};

export async function getWorkspaceOwnershipTransfer(
  workspaceId: string,
): Promise<GetOwnershipTransferResponse> {
  const response = await client.workspace[":workspaceId"][
    "ownership-transfer"
  ].$get({
    param: { workspaceId },
  });
  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }
  return response.json();
}

export async function initiateWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  toUserId: string;
  revokeOldOwnerTokens?: boolean;
}): Promise<InitiateOwnershipTransferResponse> {
  const response = await client.workspace[":workspaceId"][
    "ownership-transfer"
  ].$post({
    param: { workspaceId: input.workspaceId },
    json: {
      toUserId: input.toUserId,
      revokeOldOwnerTokens: input.revokeOldOwnerTokens ?? false,
    },
  });
  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }
  return response.json();
}

export async function confirmWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
}): Promise<ConfirmOwnershipTransferResponse> {
  const response = await client.workspace[":workspaceId"]["ownership-transfer"][
    ":transferId"
  ].confirm.$post({
    param: { workspaceId: input.workspaceId, transferId: input.transferId },
  });
  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }
  return response.json();
}

export async function declineWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
}): Promise<{ transfer: OwnershipTransferRecord }> {
  const response = await client.workspace[":workspaceId"]["ownership-transfer"][
    ":transferId"
  ].decline.$post({
    param: { workspaceId: input.workspaceId, transferId: input.transferId },
  });
  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }
  return response.json();
}

export async function cancelWorkspaceOwnershipTransfer(input: {
  workspaceId: string;
  transferId: string;
}): Promise<{ transfer: OwnershipTransferRecord }> {
  const response = await client.workspace[":workspaceId"]["ownership-transfer"][
    ":transferId"
  ].$delete({
    param: { workspaceId: input.workspaceId, transferId: input.transferId },
  });
  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }
  return response.json();
}
