import { EmailTemplateFields } from "./email-template-fields";
import { EmailTemplateToolbar } from "./email-template-toolbar";
import { useEmailTemplateEditor } from "../use-email-template-editor";

import {
  Button,
  Input,
  Label,
  SettingsCard,
  SettingsSection,
} from "../../../ui/upstream";

export interface EmailTemplateEditorProps {
  workspaceId: string;
  brandName: string;
  hidePoweredBy?: boolean;
  disabled?: boolean;
}

/**
 * Split-pane visual block + raw HTML email template editor with brand switcher,
 * Load/Save persistence, sandboxed live preview, and rate-limited Send Test (#332).
 */
export function EmailTemplateEditor({
  workspaceId,
  brandName,
  hidePoweredBy,
  disabled,
}: EmailTemplateEditorProps) {
  const editor = useEmailTemplateEditor({
    workspaceId,
    brandName,
    hidePoweredBy,
    disabled,
  });
  const { t, baseId, mode, setMode, subject, setSubject, busy, status } =
    editor;

  return (
    <SettingsSection
      title={t("settings-workspace.branding.emailTemplates.title")}
    >
      <SettingsCard>
        <div className="space-y-4 p-4">
          <p className="text-sm text-muted-foreground">
            {t("settings-workspace.branding.emailTemplates.description")}
          </p>
          <EmailTemplateToolbar
            brands={editor.brands}
            selectedBrandId={editor.selectedBrandId}
            setSelectedBrandId={editor.setSelectedBrandId}
            templateKey={editor.templateKey}
            setTemplateKey={editor.setTemplateKey}
            disabled={disabled}
            busy={busy}
            onLoad={() => void editor.handleLoad()}
            onSave={() => void editor.handleSave()}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "blocks" ? "default" : "outline"}
              disabled={disabled}
              onClick={() => setMode("blocks")}
            >
              {t("settings-workspace.branding.emailTemplates.modeBlocks")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "html" ? "default" : "outline"}
              disabled={disabled}
              onClick={() => setMode("html")}
            >
              {t("settings-workspace.branding.emailTemplates.modeHtml")}
            </Button>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-subject`}>
                  {t("settings-workspace.branding.emailTemplates.subject")}
                </Label>
                <Input
                  id={`${baseId}-subject`}
                  value={subject}
                  disabled={disabled}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <EmailTemplateFields
                mode={mode}
                baseId={baseId}
                disabled={disabled}
                heading={editor.heading}
                body={editor.body}
                buttonLabel={editor.buttonLabel}
                buttonUrl={editor.buttonUrl}
                htmlBody={editor.htmlBody}
                setHeading={editor.setHeading}
                setBody={editor.setBody}
                setButtonLabel={editor.setButtonLabel}
                setButtonUrl={editor.setButtonUrl}
                setHtmlBody={editor.setHtmlBody}
              />

              <div className="flex flex-wrap items-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled || busy}
                  onClick={() => void editor.handlePreview()}
                >
                  {t("settings-workspace.branding.emailTemplates.preview")}
                </Button>
                <div className="flex flex-1 items-center gap-2">
                  <Input
                    type="email"
                    aria-label={t(
                      "settings-workspace.branding.emailTemplates.sendTestTo",
                    )}
                    placeholder={t(
                      "settings-workspace.branding.emailTemplates.sendTestTo",
                    )}
                    value={editor.testTo}
                    disabled={disabled}
                    onChange={(e) => editor.setTestTo(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={disabled || busy || !editor.testTo.trim()}
                    onClick={() => void editor.handleSendTest()}
                  >
                    {t("settings-workspace.branding.emailTemplates.sendTest")}
                  </Button>
                </div>
              </div>
              {status ? (
                <p
                  role={status.kind === "error" ? "alert" : "status"}
                  className={
                    status.kind === "error"
                      ? "text-xs text-destructive"
                      : "text-xs text-muted-foreground"
                  }
                >
                  {status.message}
                </p>
              ) : null}
            </div>

            <div className="min-h-[260px] overflow-hidden rounded-md border border-border bg-muted/20">
              {editor.previewHtml ? (
                <iframe
                  title={t(
                    "settings-workspace.branding.emailTemplates.previewTitle",
                  )}
                  sandbox=""
                  srcDoc={editor.previewHtml}
                  className="h-[320px] w-full border-0 bg-background"
                />
              ) : (
                <div className="flex h-full min-h-[260px] items-center justify-center p-6 text-center text-xs text-muted-foreground">
                  {t("settings-workspace.branding.emailTemplates.previewTitle")}
                </div>
              )}
            </div>
          </div>
        </div>
      </SettingsCard>
    </SettingsSection>
  );
}
