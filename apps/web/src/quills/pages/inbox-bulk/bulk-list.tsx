import { type ReactNode, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { FloatingActionBar } from "../../ui/inbox/floating-action-bar";
import {
  Button,
  Checkbox,
  Label,
  useCommandPaletteStore,
} from "../../ui/upstream";
import { SelectionContext } from "./selection-context";
import { useBulkSelection } from "./use-bulk-selection";
import { BulkDialog } from "./bulk-dialog";
import { bulkLimit } from "./selection";
import type { ListKind, BulkRow } from "./bulk-types";

interface Props {
  kind: ListKind;
  rows: readonly BulkRow[];
  active?: string | null;
  children: ReactNode;
  scope: string;
}
export function BulkList(props: Props) {
  const { workspaceId, viewer, permissions, permissionsLoading } =
    useTeamRuntime();
  if (!permissions.update || permissionsLoading || !props.rows.length)
    return props.children;
  return (
    <SelectableList
      key={JSON.stringify([workspaceId, viewer.id, props.scope, props.kind])}
      {...props}
    />
  );
}
function SelectableList({ kind, rows, active, children }: Props) {
  const { t } = useTranslation("quills");
  const {
    failedIds,
    selected,
    menu,
    show,
    clear,
    toggle,
    toggleAll,
    run,
    canDelete,
    pending,
  } = useBulkSelection(kind, rows, active);
  const count = selected.size;
  const checked = rows.slice(0, bulkLimit).every((row) => selected.has(row.id));
  const failed = rows.filter(
    (row) => selected.has(row.id) && failedIds.includes(row.id),
  );
  const actions = t("team-conversations.bulk.actions");
  useEffect(() => {
    if (!count || pending) return;
    const bulkAction = {
      value: "inbox-bulk",
      label: actions,
      onRun: () => show("actions"),
    };
    useCommandPaletteStore.setState({ bulkAction });
    return () => {
      if (useCommandPaletteStore.getState().bulkAction === bulkAction)
        useCommandPaletteStore.setState({ bulkAction: undefined });
    };
  }, [count, pending, actions, show]);
  return (
    <SelectionContext.Provider
      value={{ selected, toggle, pending, show: () => show("actions") }}
    >
      <Label className="flex px-1 py-2 text-xs font-normal text-muted-foreground">
        <Checkbox
          checked={checked}
          indeterminate={count > 0 && !checked}
          disabled={pending}
          onClick={toggleAll}
        />
        {t("team-conversations.bulk.all", {
          count: Math.min(rows.length, bulkLimit),
        })}
      </Label>
      {failed.length > 0 && (
        <p role="alert" className="px-2 text-sm text-destructive">
          {t("team-conversations.bulk.error")}{" "}
          {failed.map((row) => row.label).join(", ")}
        </p>
      )}
      {children}
      {count > 0 && (
        <FloatingActionBar
          label={actions}
          status={
            <span className="ps-2 text-xs">
              {t("team-conversations.bulk.selected", { count })}
            </span>
          }
          primary={{
            id: "actions",
            label: actions,
            onSelect: () => show("actions"),
            disabled: pending,
          }}
        >
          <Button variant="ghost" size="sm" disabled={pending} onClick={clear}>
            {t("team-conversations.bulk.clear")}
          </Button>
        </FloatingActionBar>
      )}
      {menu && count > 0 && (
        <BulkDialog
          key={menu}
          kind={kind}
          menu={menu}
          show={show}
          run={run}
          canDelete={canDelete}
          count={count}
          dismiss={() => show(null)}
        />
      )}
    </SelectionContext.Provider>
  );
}
