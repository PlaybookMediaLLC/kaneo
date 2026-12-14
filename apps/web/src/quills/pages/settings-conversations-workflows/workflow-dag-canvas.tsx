import { Filter, GitBranch, Play, Zap } from "lucide-react";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../ui/upstream";
import type { WorkflowTriggerType } from "./workflow-api-types";
import {
  WORKFLOW_ACTION_TYPE_KEYS,
  WORKFLOW_NODE_TYPE_KEYS,
  WORKFLOW_TRIGGER_KEYS,
} from "./workflow-labels";
import {
  computeDagLayers,
  type EditableGraph,
  type EditableNode,
} from "./workflow-types";

interface EdgePath {
  key: string;
  d: string;
  midX: number;
  midY: number;
  label?: string;
}

const NODE_STYLE: Record<
  EditableNode["type"],
  { border: string; icon: ReactNode }
> = {
  trigger: {
    border: "border-primary/40 bg-primary/5",
    icon: <Play className="size-3.5 text-primary" aria-hidden="true" />,
  },
  condition: {
    border: "border-warning/40 bg-warning/5",
    icon: (
      <Filter className="size-3.5 text-warning-foreground" aria-hidden="true" />
    ),
  },
  branch: {
    border: "border-info/40 bg-info/5",
    icon: (
      <GitBranch className="size-3.5 text-info-foreground" aria-hidden="true" />
    ),
  },
  action: {
    border: "border-success/40 bg-success/5",
    icon: (
      <Zap className="size-3.5 text-success-foreground" aria-hidden="true" />
    ),
  },
};

function describeNode(
  node: EditableNode,
  triggerType: string,
  t: (key: string) => string,
): string {
  if (node.type === "trigger") {
    const key = WORKFLOW_TRIGGER_KEYS[triggerType as WorkflowTriggerType];
    return key ? t(key) : triggerType;
  }
  if (node.type === "condition") {
    const first = node.condition.rules[0];
    return first ? `${first.field} ${first.op}` : node.id;
  }
  if (node.type === "branch") {
    return node.branches.map((b) => b.key).join(" / ");
  }
  return t(WORKFLOW_ACTION_TYPE_KEYS[node.action.type]);
}

function useMeasuredEdgePaths(
  canvasRef: React.RefObject<HTMLDivElement | null>,
  graph: EditableGraph,
): EdgePath[] {
  const [paths, setPaths] = useState<EdgePath[]>([]);

  const measure = useCallback(() => {
    const root = canvasRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const next: EdgePath[] = [];
    for (let i = 0; i < graph.edges.length; i += 1) {
      const edge = graph.edges[i]!;
      const fromEl = root.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(edge.from)}"]`,
      );
      const toEl = root.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(edge.to)}"]`,
      );
      if (!fromEl || !toEl) continue;
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      const x1 = fromRect.left - rootRect.left + fromRect.width / 2;
      const y1 = fromRect.bottom - rootRect.top;
      const x2 = toRect.left - rootRect.left + toRect.width / 2;
      const y2 = toRect.top - rootRect.top;
      const cy = (y1 + y2) / 2;
      next.push({
        key: `${edge.from}-${edge.to}-${edge.branch ?? i}`,
        d: `M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}`,
        midX: (x1 + x2) / 2,
        midY: cy,
        label: edge.branch,
      });
    }
    setPaths(next);
  }, [canvasRef, graph]);

  useLayoutEffect(() => {
    measure();
    const root = canvasRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [canvasRef, measure]);

  return paths;
}

export interface WorkflowDagCanvasProps {
  graph: EditableGraph;
  triggerType: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function WorkflowDagCanvas({
  graph,
  triggerType,
  selectedId,
  onSelect,
}: WorkflowDagCanvasProps) {
  const { t } = useTranslation("quills");
  const canvasRef = useRef<HTMLDivElement>(null);
  const layers = useMemo(() => computeDagLayers(graph), [graph]);
  const edgePaths = useMeasuredEdgePaths(canvasRef, graph);

  return (
    <div
      ref={canvasRef}
      className="relative min-h-64 overflow-x-auto rounded-xl border bg-muted/15 p-6"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <marker
            id="dag-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L0,6 L6,3 z" className="fill-muted-foreground/70" />
          </marker>
        </defs>
        {edgePaths.map((edge) => (
          <g key={edge.key}>
            <path
              d={edge.d}
              fill="none"
              strokeWidth={1.75}
              markerEnd="url(#dag-arrow)"
              className="stroke-muted-foreground/60"
            />
            {edge.label ? (
              <text
                x={edge.midX}
                y={edge.midY - 4}
                textAnchor="middle"
                className="fill-foreground text-xs font-medium"
              >
                {edge.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-12">
        {layers.map((layer) => (
          <div
            key={layer.map((n) => n.id).join("|")}
            className="flex flex-wrap items-center justify-center gap-6"
          >
            {layer.map((node) => {
              const style = NODE_STYLE[node.type];
              const outgoingCount = graph.edges.filter(
                (edge) => edge.from === node.id,
              ).length;
              return (
                <button
                  key={node.id}
                  type="button"
                  data-node-id={node.id}
                  aria-pressed={selectedId === node.id}
                  onClick={() => onSelect(node.id)}
                  className={cn(
                    "flex w-56 flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-left shadow-xs transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    style.border,
                    selectedId === node.id && "ring-2 ring-primary",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      {style.icon}
                      {t(WORKFLOW_NODE_TYPE_KEYS[node.type])}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {node.id}
                    </span>
                  </div>
                  <span className="truncate text-xs text-foreground">
                    {describeNode(node, triggerType, t)}
                  </span>
                  {outgoingCount === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {t("support-ops.workflows.dag.noOutgoing")}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
