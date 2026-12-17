import { useMutation } from "@tanstack/react-query";
import type { PortalProblem } from "../../core/types";
import {
  exportConversationTranscript,
  type ExportConversationTranscriptRequest,
  type ExportConversationTranscriptResponse,
} from "../../api/team/export-conversation-transcript";
// Generated with --invalidates none: the mutation changes no query that the app caches.
export function useExportConversationTranscript() {
  return useMutation<
    ExportConversationTranscriptResponse,
    PortalProblem,
    ExportConversationTranscriptRequest
  >({ gcTime: 0, mutationFn: (input) => exportConversationTranscript(input) });
}
