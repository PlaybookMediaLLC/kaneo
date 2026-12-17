import type { ListWebSourcesResponse } from "../../api/team/list-web-sources";
import type { ListAssistantDocumentsResponse } from "../../api/team/list-assistant-documents";
import type { ListSnippetsResponse } from "../../api/team/list-snippets";

export type Snippet = ListSnippetsResponse["items"][number];
export type Source =
  | { kind: "web"; data: ListWebSourcesResponse["items"][number] }
  | { kind: "file"; data: ListAssistantDocumentsResponse["items"][number] }
  | { kind: "snippet"; data: Snippet };
export type Editor = "web" | "file" | "snippet" | Snippet;
