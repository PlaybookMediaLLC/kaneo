import type { BulkUpdateConversationsRequest } from "../../api/team/bulk-update-conversations";
import type { BulkUpdateTicketsRequest } from "../../api/team/bulk-update-tickets";
export type ListKind = "conversations" | "spam" | "tickets";
export type BulkAction =
  | BulkUpdateConversationsRequest["json"]["action"]
  | Extract<BulkUpdateTicketsRequest["json"]["action"], { type: "set_status" }>
  | { type: "delete" };
export type BulkMenu =
  | "actions"
  | "assign"
  | "team"
  | "priority"
  | "tag"
  | "conversation-status"
  | "status"
  | "snooze"
  | "delete";
export interface BulkOption {
  id: string;
  label: string;
  run: () => void;
}
export interface BulkRow {
  id: string;
  label: string;
}
export interface Selection {
  selected: ReadonlySet<string>;
  toggle: (id: string, shift: boolean) => void;
  pending: boolean;
  show: () => void;
}
