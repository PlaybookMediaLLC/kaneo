import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCreateWorkItemLink } from "../../hooks/team/use-create-work-item-link";
import { StateView } from "../../ui/state-view";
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

export interface LinkWorkItemDialogProps {
  workspaceId: string;
  sourceType: "post" | "ticket" | "conversation";
  sourceId: string;
  onClose: () => void;
}

/** Searches accessible Kaneo tasks and creates a unified `work_item_link` row. */
export function LinkWorkItemDialog({
  workspaceId,
  sourceType,
  sourceId,
  onClose,
}: LinkWorkItemDialogProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const search = useGlobalSearch({
    q,
    type: "tasks",
    workspaceId,
    limit: 10,
  });
  const createLink = useCreateWorkItemLink(team.viewer);
  const tasks = (search.data?.results ?? []).filter(
    (result) => result.type === "task",
  );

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
        <Field>
          <FieldLabel htmlFor={inputId}>
            {t("team-post.linkTaskSearch")}
          </FieldLabel>
          <Input
            id={inputId}
            type="search"
            autoComplete="off"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        {createLink.error ? (
          <p role="alert" className="text-sm text-destructive-foreground">
            {t("team-post.workLinks.failed")}
          </p>
        ) : null}
        {q ? (
          <StateView
            loading={search.isLoading}
            problem={search.error ? { kind: "failed" } : null}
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
                      disabled={createLink.isPending}
                      aria-label={t("team-post.linkTaskPick", {
                        key,
                        title: task.title,
                      })}
                      onClick={() =>
                        createLink.mutate(
                          {
                            param: { workspaceId },
                            json: {
                              sourceType,
                              sourceId,
                              targetType: "task",
                              targetId: task.id,
                              relation: "implements",
                              syncMode: "both",
                            },
                          },
                          { onSuccess: onClose },
                        )
                      }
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
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
