import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCreateWorkItemLink } from "../../hooks/team/use-create-work-item-link";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  useDebouncedValue,
  useGlobalSearch,
} from "../../ui/upstream";
import { useTeamRuntime } from "../runtime";
import {
  LinkTaskSearchResults,
  LinkWorkItemOptionGrid,
  type LinkRelation,
  type LinkSyncMode,
  type TargetType,
} from "./link-work-item-parts";

export interface LinkWorkItemDialogProps {
  workspaceId: string;
  sourceType: "post" | "ticket" | "conversation";
  sourceId: string;
  onClose: () => void;
}

/** Links a work item to any Kaneo task, post, ticket, conversation, GitHub issue, or external ref (#297). */
export function LinkWorkItemDialog({
  workspaceId,
  sourceType,
  sourceId,
  onClose,
}: LinkWorkItemDialogProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const inputId = useId();
  const [targetType, setTargetType] = useState<TargetType>("task");
  const [relation, setRelation] = useState<LinkRelation>("implements");
  const [syncMode, setSyncMode] = useState<LinkSyncMode>("both");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const search = useGlobalSearch({
    q: targetType === "task" ? q : "",
    type: "tasks",
    workspaceId,
    limit: 10,
  });
  const createLink = useCreateWorkItemLink(team.viewer);
  const tasks =
    targetType === "task"
      ? (search.data?.results ?? []).filter((result) => result.type === "task")
      : [];

  const submitTarget = (targetId: string) => {
    const trimmed = targetId.trim();
    if (!trimmed) return;
    createLink.mutate(
      {
        param: { workspaceId },
        json: {
          sourceType,
          sourceId,
          targetType,
          targetId: trimmed,
          relation,
          syncMode,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup className="gap-3 p-6">
        <DialogHeader className="p-0">
          <DialogTitle>{t("team-post.linkTaskTitle")}</DialogTitle>
          <DialogDescription>{t("team-post.linkTaskText")}</DialogDescription>
        </DialogHeader>
        <LinkWorkItemOptionGrid
          targetType={targetType}
          relation={relation}
          syncMode={syncMode}
          onTargetTypeChange={(v) => {
            setTargetType(v);
            setQuery("");
          }}
          onRelationChange={setRelation}
          onSyncModeChange={setSyncMode}
        />
        <Field>
          <FieldLabel htmlFor={inputId}>
            {targetType === "task"
              ? t("team-post.linkTaskSearch")
              : t("team-post.workLinks.targetIdLabel")}
          </FieldLabel>
          <Input
            id={inputId}
            type={targetType === "task" ? "search" : "text"}
            autoComplete="off"
            autoFocus
            placeholder={
              targetType === "gh_issue"
                ? "owner/repo#123"
                : targetType === "task"
                  ? undefined
                  : t("team-post.workLinks.targetIdPlaceholder")
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        {createLink.error ? (
          <p role="alert" className="text-sm text-destructive-foreground">
            {t("team-post.workLinks.failed")}
          </p>
        ) : null}
        {targetType !== "task" ? (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={!query.trim()}
              loading={createLink.isPending}
              onClick={() => submitTarget(query)}
            >
              {t("team-post.workLinks.createLink")}
            </Button>
          </div>
        ) : q ? (
          <LinkTaskSearchResults
            loading={search.isLoading}
            hasError={Boolean(search.error)}
            pending={createLink.isPending}
            tasks={tasks}
            onPick={submitTarget}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
