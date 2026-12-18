import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Button } from "../../ui/upstream";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import { WorkflowDagCanvas } from "./workflow-dag-canvas";
import { WorkflowNodeInspector } from "./workflow-node-inspector";
import {
  createNodeOfType,
  type EditableEdge,
  type EditableGraph,
  type EditableNode,
} from "./workflow-types";

export interface WorkflowDagEditorProps {
  graph: EditableGraph;
  triggerType: string;
  options: MacroActionOptions;
  readOnly: boolean;
  onChange: (next: EditableGraph) => void;
}

function DagToolbar({
  nodeCount,
  edgeCount,
  hasTrigger,
  readOnly,
  onAddNode,
}: {
  nodeCount: number;
  edgeCount: number;
  hasTrigger: boolean;
  readOnly: boolean;
  onAddNode: (type: EditableNode["type"]) => void;
}) {
  const { t } = useTranslation("quills");
  const addTypes: EditableNode["type"][] = [
    ...(!hasTrigger ? (["trigger"] as const) : []),
    "condition",
    "branch",
    "action",
  ];
  const labelKey: Record<EditableNode["type"], string> = {
    trigger: "support-ops.workflows.dag.addTrigger",
    condition: "support-ops.workflows.dag.addCondition",
    branch: "support-ops.workflows.dag.addBranch",
    action: "support-ops.workflows.dag.addAction",
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">
          {t("support-ops.workflows.dag.title")}
        </h2>
        <Badge variant="outline" size="sm">
          {t("support-ops.workflows.dag.nodeCount", {
            nodes: nodeCount,
            edges: edgeCount,
          })}
        </Badge>
      </div>
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {addTypes.map((type) => (
            <Button
              key={type}
              type="button"
              size="xs"
              variant="outline"
              onClick={() => onAddNode(type)}
            >
              <Plus className="size-3" />
              {t(labelKey[type])}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function WorkflowDagEditor({
  graph,
  triggerType,
  options,
  readOnly,
  onChange,
}: WorkflowDagEditorProps) {
  const { t } = useTranslation("quills");
  const [selectedId, setSelectedId] = useState<string | null>(
    graph.nodes[0]?.id ?? null,
  );
  const selectedNode =
    graph.nodes.find((node) => node.id === selectedId) ?? null;

  const addNode = (type: EditableNode["type"]) => {
    const created = createNodeOfType(type, graph.nodes);
    const nextEdges =
      selectedNode && selectedNode.type !== "branch"
        ? [...graph.edges, { from: selectedNode.id, to: created.id }]
        : graph.edges;
    onChange({ nodes: [...graph.nodes, created], edges: nextEdges });
    setSelectedId(created.id);
  };

  const updateNode = (nextNode: EditableNode) => {
    const validKeys =
      nextNode.type === "branch"
        ? new Set(nextNode.branches.map((b) => b.key.trim()))
        : null;
    onChange({
      nodes: graph.nodes.map((n) => (n.id === nextNode.id ? nextNode : n)),
      edges: graph.edges.filter((edge) => {
        if (edge.from !== nextNode.id) return true;
        return validKeys
          ? edge.branch !== undefined && validKeys.has(edge.branch)
          : edge.branch === undefined;
      }),
    });
  };

  const deleteNode = (nodeId: string) => {
    const nextNodes = graph.nodes.filter((n) => n.id !== nodeId);
    onChange({
      nodes: nextNodes,
      edges: graph.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
    });
    setSelectedId(nextNodes[0]?.id ?? null);
  };

  const addEdge = (edge: EditableEdge) => {
    const exists = graph.edges.some(
      (e) =>
        e.from === edge.from && e.to === edge.to && e.branch === edge.branch,
    );
    if (!exists) onChange({ ...graph, edges: [...graph.edges, edge] });
  };

  const removeEdge = (target: EditableEdge) => {
    onChange({
      ...graph,
      edges: graph.edges.filter(
        (e) =>
          e.from !== target.from ||
          e.to !== target.to ||
          e.branch !== target.branch,
      ),
    });
  };

  return (
    <div className="space-y-3">
      <DagToolbar
        nodeCount={graph.nodes.length}
        edgeCount={graph.edges.length}
        hasTrigger={graph.nodes.some((node) => node.type === "trigger")}
        readOnly={readOnly}
        onAddNode={addNode}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <WorkflowDagCanvas
          graph={graph}
          triggerType={triggerType}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        {selectedNode ? (
          <WorkflowNodeInspector
            graph={graph}
            node={selectedNode}
            options={options}
            readOnly={readOnly}
            onUpdateNode={updateNode}
            onDeleteNode={deleteNode}
            onAddEdge={addEdge}
            onRemoveEdge={removeEdge}
          />
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            {t("support-ops.workflows.dag.selectNodeHint")}
          </div>
        )}
      </div>
    </div>
  );
}
