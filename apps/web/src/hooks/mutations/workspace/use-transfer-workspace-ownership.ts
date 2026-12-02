import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  cancelWorkspaceOwnershipTransfer,
  confirmWorkspaceOwnershipTransfer,
  declineWorkspaceOwnershipTransfer,
  initiateWorkspaceOwnershipTransfer,
} from "@/fetchers/workspace/ownership-transfer";

type InitiateTransferRequest = {
  workspaceId: string;
  toUserId: string;
  revokeOldOwnerTokens?: boolean;
};

type TransferActionRequest = {
  workspaceId: string;
  transferId: string;
};

function invalidateOwnershipQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  includeMembership: boolean,
) {
  queryClient.invalidateQueries({
    queryKey: ["workspace-ownership-transfer", workspaceId],
  });
  if (!includeMembership) return;
  queryClient.invalidateQueries({
    queryKey: ["workspace", "full", workspaceId],
  });
  queryClient.invalidateQueries({
    queryKey: ["workspace-users", workspaceId],
  });
  queryClient.invalidateQueries({
    queryKey: ["workspace-user", "active"],
  });
  queryClient.invalidateQueries({
    queryKey: ["workspace-capabilities", workspaceId],
  });
  queryClient.invalidateQueries({ queryKey: ["active-organization"] });
}

export function useTransferWorkspaceOwnership() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: InitiateTransferRequest) =>
      initiateWorkspaceOwnershipTransfer(request),
    onSuccess: (_data, variables) => {
      invalidateOwnershipQueries(queryClient, variables.workspaceId, false);
    },
  });
}

export function useConfirmWorkspaceOwnershipTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: TransferActionRequest) =>
      confirmWorkspaceOwnershipTransfer(request),
    onSuccess: (_data, variables) => {
      invalidateOwnershipQueries(queryClient, variables.workspaceId, true);
    },
  });
}

export function useDeclineWorkspaceOwnershipTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: TransferActionRequest) =>
      declineWorkspaceOwnershipTransfer(request),
    onSuccess: (_data, variables) => {
      invalidateOwnershipQueries(queryClient, variables.workspaceId, false);
    },
  });
}

export function useCancelWorkspaceOwnershipTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: TransferActionRequest) =>
      cancelWorkspaceOwnershipTransfer(request),
    onSuccess: (_data, variables) => {
      invalidateOwnershipQueries(queryClient, variables.workspaceId, false);
    },
  });
}

export default useTransferWorkspaceOwnership;
