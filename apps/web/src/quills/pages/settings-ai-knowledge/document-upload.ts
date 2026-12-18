import { uploadObject } from "../../core/upload-object";
import { useCreateUpload } from "../../hooks/team/use-create-upload";
import { useUploadAssistantDocument } from "../../hooks/team/use-upload-assistant-document";
import { useUploadAssistantPdfDocument } from "../../hooks/team/use-upload-assistant-pdf-document";
import { useTeamRuntime } from "../../team/runtime";

export function useDocumentUpload() {
  const { workspaceId, viewer } = useTeamRuntime();
  const upload = useCreateUpload();
  const text = useUploadAssistantDocument(viewer);
  const pdf = useUploadAssistantPdfDocument(viewer);
  return async (file: File | null, title: string) => {
    if (!file?.size || file.name.length > 255 || !title) return false;
    const param = { workspaceId };
    const fileName = file.name;
    const size = file.size;
    if (/\.pdf$/i.test(fileName)) {
      if (size > 10 * 1024 * 1024) return false;
      const contentType = "application/pdf";
      const target = await upload.mutateAsync({
        param,
        json: { purpose: "file", filename: fileName, contentType, size },
      });
      await uploadObject(file, target);
      await pdf.mutateAsync({
        param,
        json: { title, fileName, key: target.key, contentType, size },
      });
    } else {
      if (!/\.(txt|md|markdown)$/i.test(fileName) || size > 400000)
        return false;
      const content = (await file.text()).trim();
      if (!content || content.length > 100000 || content.includes("\0"))
        return false;
      const mimeType = /\.txt$/i.test(fileName)
        ? "text/plain"
        : "text/markdown";
      await text.mutateAsync({
        param,
        json: { title, fileName, mimeType, content },
      });
    }
    return true;
  };
}
