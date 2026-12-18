import { useId } from "react";
import { useTranslation } from "react-i18next";
import { StateView } from "../../ui/state-view";
import {
  Button,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";

export type TargetType =
  | "task"
  | "post"
  | "ticket"
  | "conversation"
  | "gh_issue"
  | "external";
export type LinkRelation =
  | "implements"
  | "duplicates"
  | "blocks"
  | "relates_to";
export type LinkSyncMode = "both" | "pull" | "push" | "none";

function OptionSelect<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(v) => {
          if (v) onChange(v as T);
        }}
      >
        <SelectTrigger id={id} size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

export function LinkWorkItemOptionGrid({
  targetType,
  relation,
  syncMode,
  onTargetTypeChange,
  onRelationChange,
  onSyncModeChange,
}: {
  targetType: TargetType;
  relation: LinkRelation;
  syncMode: LinkSyncMode;
  onTargetTypeChange: (v: TargetType) => void;
  onRelationChange: (v: LinkRelation) => void;
  onSyncModeChange: (v: LinkSyncMode) => void;
}) {
  const { t } = useTranslation("quills");
  const targetTypeItems: Array<{ value: TargetType; label: string }> = [
    { value: "task", label: t("team-post.workLinks.types.task") },
    { value: "post", label: t("team-post.workLinks.types.post") },
    { value: "ticket", label: t("team-post.workLinks.types.ticket") },
    {
      value: "conversation",
      label: t("team-post.workLinks.types.conversation"),
    },
    { value: "gh_issue", label: t("team-post.workLinks.types.gh_issue") },
    { value: "external", label: t("team-post.workLinks.types.external") },
  ];
  const relationItems: Array<{ value: LinkRelation; label: string }> = [
    {
      value: "implements",
      label: t("team-post.workLinks.relations.implements"),
    },
    {
      value: "duplicates",
      label: t("team-post.workLinks.relations.duplicates"),
    },
    { value: "blocks", label: t("team-post.workLinks.relations.blocks") },
    {
      value: "relates_to",
      label: t("team-post.workLinks.relations.relates_to"),
    },
  ];
  const syncModeItems: Array<{ value: LinkSyncMode; label: string }> = [
    { value: "both", label: t("team-post.workLinks.modes.both") },
    { value: "pull", label: t("team-post.workLinks.modes.pull") },
    { value: "push", label: t("team-post.workLinks.modes.push") },
    { value: "none", label: t("team-post.workLinks.modes.none") },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      <OptionSelect
        label={t("team-post.workLinks.targetTypeLabel")}
        value={targetType}
        items={targetTypeItems}
        onChange={onTargetTypeChange}
      />
      <OptionSelect
        label={t("team-post.workLinks.relationLabel")}
        value={relation}
        items={relationItems}
        onChange={onRelationChange}
      />
      <OptionSelect
        label={t("team-post.workLinks.syncModeLabel")}
        value={syncMode}
        items={syncModeItems}
        onChange={onSyncModeChange}
      />
    </div>
  );
}

export function LinkTaskSearchResults({
  loading,
  hasError,
  pending,
  tasks,
  onPick,
}: {
  loading: boolean;
  hasError: boolean;
  pending: boolean;
  tasks: ReadonlyArray<{
    id: string;
    title: string;
    projectSlug?: string | null;
    taskNumber?: number | null;
  }>;
  onPick: (taskId: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <StateView
      loading={loading}
      problem={hasError ? { kind: "failed" } : null}
      empty={!tasks.length}
      emptyDescription={t("team-post.linkTaskNone")}
    >
      <ul className="grid gap-1">
        {tasks.map((task) => {
          const key =
            task.projectSlug && task.taskNumber
              ? `${task.projectSlug}-${task.taskNumber}`
              : "";
          return (
            <li key={task.id}>
              <Button
                variant="ghost"
                className="w-full justify-start"
                disabled={pending}
                aria-label={t("team-post.linkTaskPick", {
                  key,
                  title: task.title,
                })}
                onClick={() => onPick(task.id)}
              >
                {key ? (
                  <span className="font-mono text-xs text-muted-foreground">
                    {key}
                  </span>
                ) : null}
                <span className="truncate">{task.title}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </StateView>
  );
}
