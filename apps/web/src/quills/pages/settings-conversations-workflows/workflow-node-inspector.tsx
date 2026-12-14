import { Link2, Plus, Trash2, Unlink } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import { WorkflowActionEditor } from "./workflow-action-editor";
import { WorkflowConditionEditor } from "./workflow-condition-editor";
import { WORKFLOW_NODE_TYPE_KEYS } from "./workflow-labels";
import {
  createDefaultCondition,
  nextLocalId,
  type EditableEdge,
  type EditableGraph,
  type EditableNode,
} from "./workflow-types";

export interface WorkflowNodeInspectorProps {
  graph: EditableGraph;
  node: EditableNode;
  options: MacroActionOptions;
  readOnly: boolean;
  onUpdateNode: (next: EditableNode) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddEdge: (edge: EditableEdge) => void;
  onRemoveEdge: (edge: EditableEdge) => void;
}

function BranchPathsEditor({
  node,
  onChange,
}: {
  node: Extract<EditableNode, { type: "branch" }>;
  onChange: (next: EditableNode) => void;
}) {
  const { t } = useTranslation("quills");
  const addBranch = () => {
    if (node.branches.length >= 10) return;
    onChange({
      ...node,
      branches: [
        ...node.branches,
        {
          id: nextLocalId("branch"),
          key: `path-${node.branches.length + 1}`,
          condition: createDefaultCondition(),
        },
      ],
    });
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">
          {t("support-ops.workflows.dag.branchesTitle")}
        </span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={node.branches.length >= 10}
          onClick={addBranch}
        >
          <Plus className="size-3" />
          {t("support-ops.workflows.dag.addBranchPath")}
        </Button>
      </div>
      {node.branches.map((branch) => (
        <div
          key={branch.id}
          className="space-y-2 rounded-lg border bg-muted/20 p-2.5"
        >
          <div className="flex items-center gap-2">
            <Input
              size="sm"
              aria-label={t("support-ops.workflows.dag.branchKeyLabel")}
              placeholder={t("support-ops.workflows.dag.branchKeyPlaceholder")}
              value={branch.key}
              onChange={(e) =>
                onChange({
                  ...node,
                  branches: node.branches.map((item) =>
                    item.id === branch.id
                      ? { ...item, key: e.target.value }
                      : item,
                  ),
                })
              }
            />
            {node.branches.length > 1 ? (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={t("support-ops.workflows.dag.removeBranchPath")}
                onClick={() =>
                  onChange({
                    ...node,
                    branches: node.branches.filter(
                      (item) => item.id !== branch.id,
                    ),
                  })
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
          <WorkflowConditionEditor
            condition={branch.condition}
            onChange={(condition) =>
              onChange({
                ...node,
                branches: node.branches.map((item) =>
                  item.id === branch.id ? { ...item, condition } : item,
                ),
              })
            }
          />
        </div>
      ))}
    </div>
  );
}

function AddEdgeControls({
  isBranch,
  branchKeys,
  targets,
  onConnect,
}: {
  isBranch: boolean;
  branchKeys: readonly string[];
  targets: readonly EditableNode[];
  onConnect: (targetId: string, branchKey: string) => void;
}) {
  const { t } = useTranslation("quills");
  const [targetId, setTargetId] = useState("");
  const [branchKey, setBranchKey] = useState("");

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {isBranch && branchKeys.length > 0 ? (
        <Select
          items={branchKeys.map((k) => ({ value: k, label: k }))}
          value={branchKey || null}
          onValueChange={(next) => {
            if (next) setBranchKey(next);
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={t("support-ops.workflows.dag.branchPathLabel")}
            className="w-28"
          >
            <SelectValue
              placeholder={t("support-ops.workflows.dag.branchPathLabel")}
            >
              {(cur: string | null) =>
                cur ?? t("support-ops.workflows.dag.branchPathLabel")
              }
            </SelectValue>
          </SelectTrigger>
          <PortalSelectContent>
            <SelectGroup>
              {branchKeys.map((key) => (
                <SelectItem key={key} value={key}>
                  {key}
                </SelectItem>
              ))}
            </SelectGroup>
          </PortalSelectContent>
        </Select>
      ) : null}
      <Select
        items={targets.map((n) => ({ value: n.id, label: n.id }))}
        value={targetId || null}
        onValueChange={(next) => {
          if (next) setTargetId(next);
        }}
      >
        <SelectTrigger
          size="sm"
          aria-label={t("support-ops.workflows.dag.targetStepLabel")}
          className="min-w-36 flex-1"
        >
          <SelectValue
            placeholder={t("support-ops.workflows.dag.targetStepLabel")}
          >
            {(cur: string | null) =>
              cur ?? t("support-ops.workflows.dag.targetStepLabel")
            }
          </SelectValue>
        </SelectTrigger>
        <PortalSelectContent>
          <SelectGroup>
            {targets.map((candidate) => (
              <SelectItem key={candidate.id} value={candidate.id}>
                {t("support-ops.workflows.dag.targetStepOption", {
                  id: candidate.id,
                  type: t(WORKFLOW_NODE_TYPE_KEYS[candidate.type]),
                })}
              </SelectItem>
            ))}
          </SelectGroup>
        </PortalSelectContent>
      </Select>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!targetId || (isBranch && !branchKey)}
        onClick={() => {
          onConnect(targetId, branchKey);
          setTargetId("");
          setBranchKey("");
        }}
      >
        <Link2 className="size-3.5" />
        {t("support-ops.workflows.dag.addConnection")}
      </Button>
    </div>
  );
}

function OutgoingEdgesEditor({
  graph,
  node,
  readOnly,
  onAddEdge,
  onRemoveEdge,
}: {
  graph: EditableGraph;
  node: EditableNode;
  readOnly: boolean;
  onAddEdge: (edge: EditableEdge) => void;
  onRemoveEdge: (edge: EditableEdge) => void;
}) {
  const { t } = useTranslation("quills");
  const outgoing = graph.edges.filter((edge) => edge.from === node.id);
  const targets = graph.nodes.filter((candidate) => candidate.id !== node.id);
  const branchKeys =
    node.type === "branch"
      ? node.branches.map((b) => b.key.trim()).filter(Boolean)
      : [];

  return (
    <div className="space-y-2.5 border-t pt-3">
      <p className="text-xs font-medium">
        {t("support-ops.workflows.dag.connectionsTitle")}
      </p>
      {outgoing.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("support-ops.workflows.dag.noConnections")}
        </p>
      ) : (
        <div className="space-y-1.5">
          {outgoing.map((edge, idx) => (
            <div
              key={`${edge.from}-${edge.to}-${edge.branch ?? idx}`}
              className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs"
            >
              <div className="flex items-center gap-1.5 truncate">
                <Link2 className="size-3 text-muted-foreground" />
                {edge.branch ? (
                  <Badge variant="secondary" size="sm">
                    {edge.branch}
                  </Badge>
                ) : null}
                <span className="font-mono">{edge.to}</span>
              </div>
              {!readOnly ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("support-ops.workflows.dag.removeEdge")}
                  onClick={() => onRemoveEdge(edge)}
                >
                  <Unlink className="size-3" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {!readOnly && targets.length > 0 ? (
        <AddEdgeControls
          isBranch={node.type === "branch"}
          branchKeys={branchKeys}
          targets={targets}
          onConnect={(targetId, branchKey) =>
            onAddEdge({
              from: node.id,
              to: targetId,
              ...(node.type === "branch" && branchKey
                ? { branch: branchKey }
                : {}),
            })
          }
        />
      ) : null}
    </div>
  );
}

export function WorkflowNodeInspector({
  graph,
  node,
  options,
  readOnly,
  onUpdateNode,
  onDeleteNode,
  onAddEdge,
  onRemoveEdge,
}: WorkflowNodeInspectorProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" size="sm">
            {t(WORKFLOW_NODE_TYPE_KEYS[node.type])}
          </Badge>
          <span className="font-mono text-xs text-muted-foreground">
            {node.id}
          </span>
        </div>
        {!readOnly ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => onDeleteNode(node.id)}
          >
            <Trash2 className="size-3.5" />
            {t("support-ops.workflows.dag.deleteNode")}
          </Button>
        ) : null}
      </div>
      <div className={readOnly ? "pointer-events-none opacity-75" : undefined}>
        {node.type === "condition" ? (
          <WorkflowConditionEditor
            condition={node.condition}
            onChange={(condition) => onUpdateNode({ ...node, condition })}
          />
        ) : null}
        {node.type === "branch" ? (
          <BranchPathsEditor node={node} onChange={onUpdateNode} />
        ) : null}
        {node.type === "action" ? (
          <WorkflowActionEditor
            action={node.action}
            options={options}
            onChange={(action) => onUpdateNode({ ...node, action })}
          />
        ) : null}
        {node.type === "trigger" ? (
          <Label className="text-xs text-muted-foreground">
            {t("support-ops.workflows.triggerLabel")}
          </Label>
        ) : null}
      </div>
      <OutgoingEdgesEditor
        graph={graph}
        node={node}
        readOnly={readOnly}
        onAddEdge={onAddEdge}
        onRemoveEdge={onRemoveEdge}
      />
    </div>
  );
}
