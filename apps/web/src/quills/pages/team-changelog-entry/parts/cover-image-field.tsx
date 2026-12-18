import { Image, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input } from "../../../ui/upstream";
import { COVER_URL_MAX, isValidCoverUrl } from "../save-body";

export interface CoverImageFieldProps {
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
}

export function CoverImageField({
  value,
  onChange,
  readOnly,
}: CoverImageFieldProps) {
  const { t } = useTranslation("quills");
  const errorId = useId();
  const trimmed = value.trim();
  const valid = isValidCoverUrl(trimmed);
  const invalid = Boolean(trimmed && !valid);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
  }, [trimmed]);

  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2">
        <Image
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <Input
          type="url"
          aria-label={t("team-changelog.editor.coverImage")}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          placeholder={t("team-changelog.editor.coverImagePlaceholder")}
          maxLength={COVER_URL_MAX}
          readOnly={readOnly}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {!readOnly && trimmed ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("team-changelog.editor.coverImageClear")}
            onClick={() => onChange("")}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
      </div>
      {invalid ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {t("team-changelog.editor.coverImageInvalid")}
        </p>
      ) : null}
      {trimmed && valid ? (
        previewFailed ? (
          <p role="status" className="text-xs text-muted-foreground">
            {t("team-changelog.editor.coverImageLoadFailed")}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
            <img
              src={trimmed}
              alt={t("team-changelog.editor.coverImage")}
              referrerPolicy="no-referrer"
              onError={() => setPreviewFailed(true)}
              className="aspect-[16/9] max-h-56 w-full object-cover"
            />
          </div>
        )
      ) : null}
    </div>
  );
}
