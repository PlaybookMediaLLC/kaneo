import type { ExportConversationTranscriptResponse } from "../../api/team/export-conversation-transcript";

export function downloadTranscript({
  filename,
  mimeType,
  content,
}: ExportConversationTranscriptResponse) {
  const data =
    mimeType === "application/pdf"
      ? Uint8Array.from(atob(content), (char) => char.charCodeAt(0))
      : content;
  const url = URL.createObjectURL(new Blob([data], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
