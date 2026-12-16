import type { Translate } from "../settings-automation-rule/rule-labels";
import { useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import { FloatingActionBar } from "../../ui/inbox/floating-action-bar";
import { useListNavigation } from "../../ui/inbox/use-list-navigation";
import { Button, ConfirmDialog } from "../../ui/upstream";
import { RuleCommands } from "../settings-automation-rule/rule-commands";
import type { RuleOptions } from "../settings-automation-rule/rule-options";
import type {
  AutomationWorkflow,
  WorkflowEffectiveness,
} from "../settings-conversations-workflows/workflow-api-types";
import { RulePeek } from "./rule-peek";
import { RuleRows } from "./rule-rows";
import { useRuleOrder } from "./use-rule-order";

export interface RuleListProps {
  rules: AutomationWorkflow[];
  counts: WorkflowEffectiveness["workflows"];
  options: RuleOptions;
  refresh: () => void;
  onNew?: () => void;
}

const pageSize = 10;

function useList({ rules, refresh, onNew }: RuleListProps) {
  const { workspaceId } = useTeamRuntime();
  const navigate = useNavigate();
  const [current, setCurrent] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string>();
  const [peekId, setPeekId] = useState<string>();
  const ids = rules.map((rule) => rule.id);
  const activeId =
    current && ids.includes(current) ? current : (ids[0] ?? null);
  const order = useRuleOrder(ids, refresh);
  const { selection, busy } = order;
  const selected = selection.selected.size;
  const index = activeId ? ids.indexOf(activeId) : 0;
  const start = Math.floor(index / pageSize) * pageSize;
  const visible = rules.slice(start, start + pageSize);
  const peek = rules.find((rule) => rule.id === peekId);
  const deleting = rules.find((rule) => rule.id === order.target);
  const href = (id: string) =>
    teamHref(workspaceId, "/settings/automation/" + encodeURIComponent(id));
  const open = (id: string) => void navigate({ to: href(id) });
  const enabled = ![busy, peek, deleting, dragging].some(Boolean);
  useListNavigation({
    ids,
    activeId,
    onMove: setCurrent,
    onOpen: open,
    onBack: selection.clear,
    enabled,
  });

  const move = (by: 1 | -1) => {
    if (selected) {
      if (by === -1) order.up?.();
      else order.down?.();
    } else if (activeId) order.move(activeId, by);
  };

  return {
    visible,
    order,
    selected,
    selection,
    start,
    activeId,
    ids,
    index,
    enabled,
    peek,
    deleting,
    dragging,
    setDragging,
    setCurrent,
    setPeekId,
    open,
    href,
    move,
    onNew,
  };
}

type List = ReturnType<typeof useList>;
function listActions(
  { onNew, activeId, open, setPeekId, selection }: List,
  t: Translate,
) {
  return [
    {
      id: "new",
      label: t("automation.new"),
      shortcut: "n",
      onSelect: () => onNew?.(),
      disabled: !onNew,
    },
    {
      id: "open",
      label: t("automation.open"),
      onSelect: () => {
        if (activeId) open(activeId);
      },
      disabled: !activeId,
    },
    {
      id: "peek",
      label: t("automation.peek"),
      shortcut: "space",
      onSelect: () => setPeekId(activeId ?? undefined),
      disabled: !activeId,
    },
    {
      id: "select",
      label: t("automation.toggle"),
      shortcut: "x",
      onSelect: () => {
        if (activeId) selection.toggle(activeId);
      },
      disabled: !activeId,
    },
    {
      id: "range",
      label: t("automation.range"),
      shortcut: "shift+x",
      onSelect: () => {
        if (activeId) selection.toggle(activeId, true);
      },
      disabled: !activeId,
    },
  ];
}
function orderActions(
  { move, selected, order, index, activeId, ids }: List,
  t: Translate,
) {
  return [
    {
      id: "up",
      label: t("support-ops.workflows.moveUp"),
      shortcut: "alt+arrowup",
      icon: ArrowUp,
      onSelect: () => move(-1),
      disabled: selected ? !order.up : index === 0,
    },
    {
      id: "down",
      label: t("support-ops.workflows.moveDown"),
      shortcut: "alt+arrowdown",
      icon: ArrowDown,
      onSelect: () => move(1),
      disabled: selected ? !order.down : !activeId || index === ids.length - 1,
    },
    {
      id: "delete",
      label: t("automation.delete"),
      shortcut: "delete",
      onSelect: () => order.ask(activeId ?? undefined),
      disabled: !activeId || Boolean(selected),
    },
  ];
}

function listFooter(list: List, t: Translate) {
  const { ids, start, setCurrent, visible, selected } = list;
  return (
    <>
      {ids.length > pageSize && (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={!start}
            onClick={() => setCurrent(ids[start - pageSize])}
          >
            {t("automation.previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("automation.window", {
              from: start + 1,
              to: start + visible.length,
              count: ids.length,
            })}
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={start + pageSize >= ids.length}
            onClick={() => setCurrent(ids[start + pageSize])}
          >
            {t("automation.next")}
          </Button>
        </div>
      )}
      {selected > 0 && selectionBar(list, t)}
    </>
  );
}

export function RuleList(props: RuleListProps) {
  const { t } = useTranslation("quills");
  const { counts, options, rules } = props;
  const list = useList(props);
  const {
    visible,
    order,
    start,
    activeId,
    enabled,
    peek,
    deleting,
    dragging,
    setDragging,
    setCurrent,
    setPeekId,
    open,
    href,
  } = list;
  const actions = [...listActions(list, t), ...orderActions(list, t)];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{t("automation.runOrder")}</span>
        <span className="ms-auto">{t("automation.sevenDays")}</span>
        <RuleCommands
          actions={actions}
          help={t("automation.listKeys")}
          disabled={!enabled}
        />
      </div>
      {order.problem && (
        <TeamStateView problem={order.problem}>{null}</TeamStateView>
      )}
      <TeamStateView
        empty={!rules.length}
        emptyDescription={t("automation.empty")}
      >
        <RuleRows
          rules={visible}
          counts={counts}
          options={options}
          order={order}
          start={start}
          total={rules.length}
          activeId={activeId}
          dragging={dragging}
          setDragging={setDragging}
          onOpen={open}
          onPeek={setPeekId}
          href={href}
          onActive={setCurrent}
        />
        {listFooter(list, t)}
      </TeamStateView>
      {peek && (
        <RulePeek
          rule={peek}
          options={options}
          href={href(peek.id)}
          onClose={() => setPeekId(undefined)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) order.ask();
          }}
          pending={order.busy}
          title={t("automation.deleteTitle")}
          description={t("support-ops.workflows.deleteDescription", {
            name: deleting.name,
          })}
          confirmLabel={t("automation.delete")}
          onConfirm={order.confirm}
        >
          <TeamStateView problem={order.deleteError}>{null}</TeamStateView>
        </ConfirmDialog>
      )}
    </div>
  );
}

function selectionBar(
  { selected, order, selection, move }: List,
  t: Translate,
) {
  return (
    <FloatingActionBar
      label={t("automation.selected", { count: selected })}
      status={
        <span className="px-2 text-xs">
          {t("automation.selected", { count: selected })}
        </span>
      }
      actions={[
        {
          id: "up",
          icon: ArrowUp,
          label: t("support-ops.workflows.moveUp"),
          onSelect: () => move(-1),
          disabled: !order.up,
        },
        {
          id: "down",
          icon: ArrowDown,
          label: t("support-ops.workflows.moveDown"),
          onSelect: () => move(1),
          disabled: !order.down,
        },
        {
          id: "clear",
          icon: X,
          label: t("automation.clear"),
          onSelect: selection.clear,
        },
      ]}
    />
  );
}
