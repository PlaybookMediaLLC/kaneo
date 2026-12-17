import { useTranslation } from "react-i18next";
import { z } from "zod";
import { PortalForm } from "../../../ui/portal-form";
import { Button, SettingsSection, Textarea, toast } from "../../../ui/upstream";
import { portalHref } from "../../../core/portal-href";

const schema = z.object({
  customJs: z
    .string()
    .refine(
      (value) =>
        new TextEncoder().encode(value).length <= 10240 &&
        !value.includes("\0"),
    ),
});

export interface HelpScriptEditorProps {
  disabled?: boolean;
  workspaceId: string;
  domain?: string | null;
  script: string;
  savedDomain: string | null;
  onSave: (patch: {
    customJs: string;
    customJsDomain?: string;
  }) => Promise<void>;
}
export function HelpScriptEditor({
  disabled,
  workspaceId,
  domain,
  script,
  savedDomain,
  onSave,
}: HelpScriptEditorProps) {
  const { t } = useTranslation("quills");
  if (disabled) return null;
  const changed = script && domain !== savedDomain;
  const preview = domain
    ? new URL(portalHref(workspaceId, "hc"), `https://${domain}`)
    : null;
  preview?.searchParams.set("preview", "1");
  return (
    <SettingsSection title={t("helpScript.title")}>
      <p id="help-script-warning" className="text-sm text-muted-foreground">
        {domain
          ? t("helpScript.warning", { domain })
          : t("helpScript.disabled")}
      </p>
      {changed && (
        <p role="status">{t("helpScript.changed", { domain: savedDomain })}</p>
      )}
      {preview && (
        <a
          className="text-sm underline"
          href={preview.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("helpScript.preview")}
        </a>
      )}
      {!domain && !script ? (
        <Textarea
          aria-label={t("helpScript.title")}
          disabled
          aria-describedby="help-script-warning"
        />
      ) : (
        <PortalForm
          schema={schema}
          defaultValues={{ customJs: script }}
          values={{ customJs: script }}
          className="max-w-none gap-3 py-0"
          submitKey={domain ? "helpScript.save" : "helpScript.clear"}
          onSubmit={async ({ customJs }) => {
            if (!domain && !script) return;
            await onSave({
              customJs: domain ? customJs : "",
              customJsDomain: domain ?? undefined,
            });
            toast.success(t("settings-workspace.branding.saved"));
          }}
        >
          {(form) => (
            <>
              <Textarea
                aria-label={t("helpScript.title")}
                aria-describedby="help-script-warning"
                aria-invalid={Boolean(form.formState.errors.customJs)}
                spellCheck={false}
                autoComplete="off"
                rows={8}
                className="font-mono text-sm"
                readOnly={!domain}
                {...form.register("customJs")}
              />
              {form.formState.errors.customJs && (
                <p role="alert">{t("helpScript.limit")}</p>
              )}
              {domain && script && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    form.setValue("customJs", "", { shouldDirty: true })
                  }
                >
                  {t("helpScript.reset")}
                </Button>
              )}
            </>
          )}
        </PortalForm>
      )}
    </SettingsSection>
  );
}
