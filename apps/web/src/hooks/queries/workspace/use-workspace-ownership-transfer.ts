import { useQuery } from "@tanstack/react-query";
import { getWorkspaceOwnershipTransfer } from "@/fetchers/workspace/ownership-transfer";

export function useWorkspaceOwnershipTransfer(
  workspaceId: string | undefined,
  userId?: string | undefined,
) {
  return useQuery({
    queryKey: ["workspace-ownership-transfer", workspaceId, userId],
    enabled: Boolean(workspaceId && userId),
    queryFn: () => getWorkspaceOwnershipTransfer(workspaceId as string),
  });
}

export default useWorkspaceOwnershipTransfer;
