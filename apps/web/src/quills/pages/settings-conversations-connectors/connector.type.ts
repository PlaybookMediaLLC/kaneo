import type { GetConnectorResponse } from "../../api/team/get-connector";
import type { ListConnectorsResponse } from "../../api/team/list-connectors";

export type { GetConnectorResponse };
export type ConnectorSummaryItem = ListConnectorsResponse["items"][number];
export type ConnectorToolItem = GetConnectorResponse["tools"][number];
export type ConnectorToolPolicy = ConnectorToolItem["policy"];

export interface ConnectorFormValues {
  name: string;
  url: string;
  authMode: "none" | "bearer" | "oauth";
  bearerToken: string;
  clearBearerToken: boolean;
  enabled: boolean;
  assignments: { agent: boolean; copilot: boolean };
}

export interface ToolPoliciesPayload {
  groupDefaults: { read: ConnectorToolPolicy; write: ConnectorToolPolicy };
  tools: Array<{ name: string; policy: ConnectorToolPolicy }>;
}
