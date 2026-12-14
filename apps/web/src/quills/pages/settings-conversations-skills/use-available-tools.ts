import { useQueries } from "@tanstack/react-query";
import { getConnectorQuery } from "../../api/team/connectors";
import type { Viewer } from "../../core/types";
import { useListConnectors } from "../../hooks/team/use-connectors";
import { useListAssistantTools } from "../../hooks/team/use-skills";

export interface SelectableToolOption {
  name: string;
  label: string;
  description: string;
  group: "builtin" | "connector";
  connectorName?: string;
}

const CONNECTOR_PREFIX = "connector_";
const MAX_NAME = 64;

const safeSegment = (value: string) => value.replace(/[^A-Za-z0-9_-]/g, "_");

function hashSegment(value: string) {
  let sum = 5381;
  for (let i = 0; i < value.length; i++) {
    sum = ((sum << 5) + sum + value.charCodeAt(i)) | 0;
  }
  return (sum >>> 0).toString(16).padStart(8, "0");
}

function connectorToolName(slug: string, tool: string) {
  const prefix = `${CONNECTOR_PREFIX}${safeSegment(slug).slice(0, 20)}__`;
  const room = MAX_NAME - prefix.length;
  return safeSegment(tool) === tool && tool.length <= room
    ? prefix + tool
    : `${prefix}${safeSegment(tool).slice(0, room - 9)}_${hashSegment(tool)}`;
}

export function useAvailableTools(workspaceId: string, viewer: Viewer) {
  const builtinQuery = useListAssistantTools(
    { param: { workspaceId } },
    viewer,
  );
  const connectorsQuery = useListConnectors({ param: { workspaceId } }, viewer);
  const connected = (connectorsQuery.data?.items ?? []).filter(
    (item) => item.status === "connected" && item.toolCount > 0,
  );

  const detailQueries = useQueries({
    queries: connected.map((item) => ({
      ...getConnectorQuery(
        { param: { workspaceId, connectorId: item.id } },
        viewer,
      ),
      enabled: Boolean(workspaceId),
    })),
  });

  const builtinTools: SelectableToolOption[] = (builtinQuery.data?.items ?? [])
    .filter((tool) => tool.kind === "write")
    .map((tool) => ({
      name: tool.name,
      label: tool.name,
      description: tool.description,
      group: "builtin",
    }));

  const connectorTools: SelectableToolOption[] = detailQueries.flatMap(
    (query) => {
      const connector = query.data;
      if (!connector || !connector.enabled) return [];
      return connector.tools
        .filter((tool) => tool.group === "write" && tool.policy !== "never")
        .map((tool) => ({
          name: connectorToolName(connector.slug, tool.name),
          label: tool.title ?? tool.name,
          description: tool.description ?? connector.name,
          group: "connector" as const,
          connectorName: connector.name,
        }));
    },
  );

  return {
    builtinTools,
    connectorTools,
    isLoading: builtinQuery.isPending || connectorsQuery.isPending,
  };
}
