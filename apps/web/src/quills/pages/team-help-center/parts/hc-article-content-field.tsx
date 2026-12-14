import { Eye, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MarkdownContent } from "../../../ui/markdown-content";
import { Button, Label, Textarea } from "../../../ui/upstream";

export interface HcArticleContentFieldProps {
  content: string;
  preview: boolean;
  onTogglePreview: () => void;
  onChange: (value: string) => void;
}

export function HcArticleContentField({
  content,
  preview,
  onTogglePreview,
  onChange,
}: HcArticleContentFieldProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="hc-art-content">
          {t("content-admin.hc.editor.contentLabel")}
        </Label>
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={onTogglePreview}
        >
          {preview ? (
            <Pencil className="size-3" aria-hidden="true" />
          ) : (
            <Eye className="size-3" aria-hidden="true" />
          )}
          {t(
            preview
              ? "content-admin.hc.editor.write"
              : "content-admin.hc.editor.preview",
          )}
        </Button>
      </div>
      {preview ? (
        <div className="min-h-64 rounded-lg border border-border bg-muted/30 p-4">
          <MarkdownContent content={content} />
        </div>
      ) : (
        <Textarea
          id="hc-art-content"
          rows={12}
          value={content}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("content-admin.hc.editor.contentPlaceholder")}
        />
      )}
    </div>
  );
}
