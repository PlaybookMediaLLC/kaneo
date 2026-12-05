import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Button, Input, Label, Textarea } from "../../../ui/upstream";

const schema = z.object({
  version: z.string().trim().min(1).max(120),
  title: z.string().trim().max(200),
  content: z.string().trim().max(50_000),
});

type ReleaseFormValues = z.infer<typeof schema>;

export interface NewReleaseFormProps {
  onSubmit: (values: {
    version: string;
    title?: string;
    content?: string;
  }) => Promise<PortalProblem | void>;
  onCancel: () => void;
}

export function NewReleaseForm({ onSubmit, onCancel }: NewReleaseFormProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <h2 className="font-medium text-sm text-foreground">
        {t("team-releases.form.heading")}
      </h2>
      <PortalForm<ReleaseFormValues>
        schema={schema}
        defaultValues={{ version: "", title: "", content: "" }}
        submitKey="team-releases.form.submit"
        resetOnSuccess
        onSubmit={(values) =>
          onSubmit({
            version: values.version.trim(),
            title: values.title.trim() || undefined,
            content: values.content.trim() || undefined,
          })
        }
        footer={() => (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {t("team-releases.form.cancel")}
          </Button>
        )}
      >
        {(form) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="release-version-input">
                  {t("team-releases.form.versionLabel")}
                </Label>
                <Input
                  id="release-version-input"
                  aria-invalid={Boolean(form.formState.errors.version)}
                  placeholder={t("team-releases.form.versionPlaceholder")}
                  {...form.register("version")}
                />
                {form.formState.errors.version?.message ? (
                  <p role="alert" className="text-xs text-destructive">
                    {form.formState.errors.version.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="release-title-input">
                  {t("team-releases.form.titleLabel")}
                </Label>
                <Input
                  id="release-title-input"
                  placeholder={t("team-releases.form.titlePlaceholder")}
                  {...form.register("title")}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="release-content-input">
                {t("team-releases.form.contentLabel")}
              </Label>
              <Textarea
                id="release-content-input"
                placeholder={t("team-releases.form.contentPlaceholder")}
                rows={3}
                {...form.register("content")}
              />
            </div>
          </>
        )}
      </PortalForm>
    </div>
  );
}
