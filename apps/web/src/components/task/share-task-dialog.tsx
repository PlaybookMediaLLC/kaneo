import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createTaskShare,
  deleteTaskShare,
  listTaskShares,
  type TaskShareGrant,
} from "@/fetchers/task/task-shares";
import { useGetActiveWorkspaceUsers } from "@/hooks/queries/workspace-users/use-get-active-workspace-users";
import { toast } from "@/lib/toast";

type ShareTaskDialogProps = {
  taskId: string;
  workspaceId: string;
};

function TaskSharesList({
  shares,
  isLoading,
  isError,
  revoking,
  onRetry,
  onRevoke,
}: {
  shares: TaskShareGrant[];
  isLoading: boolean;
  isError: boolean;
  revoking: boolean;
  onRetry: () => void;
  onRevoke: (userId: string) => void;
}) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <p role="status" className="text-xs text-muted-foreground">
        {t("tasks:share.loading", { defaultValue: "Loading…" })}
      </p>
    );
  }
  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-2 text-xs text-destructive"
      >
        <span>
          {t("tasks:share.loadError", {
            defaultValue: "Could not load task shares.",
          })}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t("common:actions.retry", { defaultValue: "Retry" })}
        </Button>
      </div>
    );
  }
  if (shares.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t("tasks:share.empty", {
          defaultValue: "Not shared with any individual members yet.",
        })}
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-md border">
      {shares.map((share) => (
        <li
          key={share.id}
          className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {share.userName || share.userEmail || share.userId}
            </p>
            {share.userEmail && share.userName ? (
              <p className="truncate text-xs text-muted-foreground">
                {share.userEmail}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("tasks:share.revokeAria", {
              defaultValue: "Revoke access",
            })}
            disabled={revoking}
            onClick={() => onRevoke(share.userId)}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function ShareMemberPicker({
  availableMembers,
  selectedUserId,
  pending,
  onSelect,
  onAdd,
}: {
  availableMembers: Array<{
    userId: string;
    user?: { name?: string | null; email?: string | null } | null;
  }>;
  selectedUserId: string;
  pending: boolean;
  onSelect: (userId: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const selectLabel = t("tasks:share.selectMember", {
    defaultValue: "Select a workspace member",
  });
  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectedUserId}
        onValueChange={(next) => {
          if (typeof next === "string") onSelect(next);
        }}
      >
        <SelectTrigger className="flex-1" aria-label={selectLabel}>
          <SelectValue placeholder={selectLabel} />
        </SelectTrigger>
        <SelectContent>
          {availableMembers.map((member) => (
            <SelectItem key={member.userId} value={member.userId}>
              {member.user?.name || member.user?.email || member.userId}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        size="sm"
        disabled={!selectedUserId || pending}
        onClick={onAdd}
      >
        {t("tasks:share.add", { defaultValue: "Share" })}
      </Button>
    </div>
  );
}

function useTaskShareMutations(taskId: string, onAdded: () => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const addMutation = useMutation({
    mutationFn: (userId: string) => createTaskShare(taskId, userId),
    onSuccess: () => {
      onAdded();
      void queryClient.invalidateQueries({ queryKey: ["task-shares", taskId] });
      toast.success(
        t("tasks:share.added", { defaultValue: "Task shared with member" }),
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:share.error", { defaultValue: "Failed to share task" }),
      );
    },
  });
  const revokeMutation = useMutation({
    mutationFn: (userId: string) => deleteTaskShare(taskId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["task-shares", taskId] });
      toast.success(
        t("tasks:share.revoked", { defaultValue: "Share revoked" }),
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:share.revokeError", {
              defaultValue: "Failed to revoke share",
            }),
      );
    },
  });
  return { addMutation, revokeMutation };
}

export function ShareTaskDialog({ taskId, workspaceId }: ShareTaskDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const sharesQuery = useQuery({
    queryKey: ["task-shares", taskId],
    queryFn: () => listTaskShares(taskId),
    enabled: open && Boolean(taskId),
  });
  const shares = sharesQuery.data ?? [];
  const { data: activeUsers } = useGetActiveWorkspaceUsers(
    open ? workspaceId : "",
  );
  const members = activeUsers?.members ?? [];
  const sharedUserIds = new Set(shares.map((share) => share.userId));
  const availableMembers = members.filter(
    (member) => !sharedUserIds.has(member.userId),
  );
  const { addMutation, revokeMutation } = useTaskShareMutations(taskId, () =>
    setSelectedUserId(""),
  );

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setSelectedUserId("");
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 gap-1.5 text-xs"
        onClick={() => handleOpenChange(true)}
      >
        <Share2 className="size-3.5" aria-hidden="true" />
        {t("tasks:share.button", { defaultValue: "Share" })}
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogPopup className="w-full max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("tasks:share.title", { defaultValue: "Share task" })}
            </DialogTitle>
          </DialogHeader>
          <DialogPanel className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {t("tasks:share.description", {
                defaultValue:
                  "Grant a limited collaborator or teammate access to view and comment on this task.",
              })}
            </p>
            <ShareMemberPicker
              availableMembers={availableMembers}
              selectedUserId={selectedUserId}
              pending={addMutation.isPending}
              onSelect={setSelectedUserId}
              onAdd={() => {
                if (selectedUserId) addMutation.mutate(selectedUserId);
              }}
            />
            <TaskSharesList
              shares={shares}
              isLoading={sharesQuery.isLoading}
              isError={sharesQuery.isError}
              revoking={revokeMutation.isPending}
              onRetry={() => void sharesQuery.refetch()}
              onRevoke={(userId) => revokeMutation.mutate(userId)}
            />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
            >
              {t("common:actions.close", { defaultValue: "Close" })}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}
