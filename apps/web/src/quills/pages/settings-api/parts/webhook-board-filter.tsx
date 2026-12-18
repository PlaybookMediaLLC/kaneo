import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListBoards } from "../../../hooks/team/use-list-boards";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Checkbox,
  Fieldset,
  FieldsetLegend,
  Label,
} from "../../../ui/upstream";
export interface WebhookBoardFilterProps {
  ids: string[];
  onChange: (ids: string[]) => void;
}
export function WebhookBoardFilter({ ids, onChange }: WebhookBoardFilterProps) {
  const { t } = useTranslation("quills");
  const [offset, setOffset] = useState(0);
  const { viewer, workspaceId } = useTeamRuntime();
  const boards = useListBoards(
    {
      param: { workspaceId },
      query: { counts: "false", limit: "100", offset: String(offset) },
    },
    viewer,
  );
  const next = boards.data?.nextOffset;
  return (
    <Fieldset className="max-w-none gap-2">
      <FieldsetLegend className="font-medium">
        {t("hooks.boards")}
      </FieldsetLegend>
      <div className="flex items-center justify-between">
        <span role="status">
          {t("hooks.boardCount", { count: ids.length })}
        </span>
        {ids.length > 0 && (
          <Button
            variant="ghost"
            type="button"
            size="sm"
            onClick={() => onChange([])}
          >
            {t("hooks.clearBoards")}
          </Button>
        )}
      </div>
      <TeamStateView
        loading={boards.isPending}
        problem={boards.error}
        onRetry={() => void boards.refetch()}
      >
        <div className="max-h-48 overflow-y-auto">
          {boards.data?.items.map((board) => (
            <Label
              key={board.id}
              className="flex items-center gap-2 py-1 font-normal"
            >
              <Checkbox
                checked={ids.includes(board.id)}
                onCheckedChange={(checked) =>
                  onChange(
                    checked === true
                      ? [...ids, board.id]
                      : ids.filter((id) => id !== board.id),
                  )
                }
              />
              {board.name}
            </Label>
          ))}
        </div>
      </TeamStateView>
      <div className="flex gap-2">
        {offset > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOffset(Math.max(0, offset - 100))}
          >
            {t("hooks.previous")}
          </Button>
        )}
        {next != null && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setOffset(next)}
          >
            {t("hooks.next")}
          </Button>
        )}
      </div>
    </Fieldset>
  );
}
