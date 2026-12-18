import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { GetEmailAutoAckResponse } from "../../../api/team/get-email-auto-ack";
import { problemOf } from "../../../core/problem-of";
import { useSetEmailAutoAck } from "../../../hooks/team/use-set-email-auto-ack";
import { useTeamRuntime } from "../../../team/runtime";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Fieldset,
  SettingsSection,
  SettingsCard,
  toast,
} from "../../../ui/upstream";
import { AckTemplateFields } from "./ack-template-fields";
import { AckDeliveryFields } from "./ack-delivery-fields";

export type AutoAckSectionProps = {
  workspaceId: string;
  settings: GetEmailAutoAckResponse;
};
const schema = z
  .object({
    enabled: z.boolean(),
    onlyOutsideOfficeHours: z.boolean(),
    cooldownHours: z.number().int().min(1).max(168),
    delaySeconds: z.number().int().min(0).max(600),
    skipIfMedianUnderMinutes: z.number().int().min(0).max(60),
    includeWaitEstimate: z.boolean(),
    includeKbSuggestions: z.boolean(),
    subject: z.string().trim().max(200),
    body: z.string().trim().max(2000),
  })
  .refine((data) => !data.enabled || data.body.length > 0, { path: ["body"] });
type Draft = z.infer<typeof schema>;

export function AutoAckSection({ workspaceId, settings }: AutoAckSectionProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const save = useSetEmailAutoAck(viewer);
  const [version, bump] = useState(0);
  const defaults: Draft = {
    enabled: settings.enabled,
    onlyOutsideOfficeHours: settings.onlyOutsideOfficeHours,
    cooldownHours: settings.cooldownHours,
    delaySeconds: settings.delaySeconds,
    skipIfMedianUnderMinutes: settings.skipIfMedianUnderMinutes,
    includeWaitEstimate: settings.includeWaitEstimate,
    includeKbSuggestions: settings.includeKbSuggestions,
    subject: settings.subject ?? "",
    body:
      settings.body ??
      (settings.customMessage?.trim() ||
        t("settings-conversations.email.autoAck.defaultBody", {
          interpolation: { prefix: "[[", suffix: "]]" },
        })),
  };
  const submit = async (value: Draft) => {
    const problem = await problemOf(
      save.mutateAsync({
        param: { workspaceId },
        json: { ...value, subject: value.subject || null },
      }),
    );
    if (problem) return problem;
    bump((previous) => previous + 1);
    toast.success(t("settings-conversations.email.autoAck.saved"));
  };
  return (
    <div id="auto-ack" className="scroll-mt-4">
      <SettingsSection title={t("settings-conversations.email.autoAck.title")}>
        <SettingsCard>
          <PortalForm
            key={version}
            schema={schema}
            defaultValues={defaults}
            values={defaults}
            className="max-w-none p-4 text-sm"
            submitKey="settings-conversations.email.autoAck.save"
            onSubmit={submit}
            footer={(form) => (
              <Button
                type="button"
                className="ms-auto"
                variant="secondary"
                disabled={
                  !form.formState.isDirty || form.formState.isSubmitting
                }
                onClick={() => bump((previous) => previous + 1)}
              >
                {t("settings-conversations.email.autoAck.reset")}
              </Button>
            )}
          >
            {(form) => {
              const value = form.watch();
              const edit = (patch: Partial<Draft>) => {
                for (const key of Object.keys(patch) as (keyof Draft)[])
                  form.setValue(key, patch[key]!, { shouldDirty: true });
              };
              return (
                <Fieldset
                  disabled={form.formState.isSubmitting}
                  className="grid min-w-0 max-w-none gap-4"
                  onKeyDown={(event) => {
                    if (
                      !event.nativeEvent.isComposing &&
                      (event.metaKey || event.ctrlKey) &&
                      event.key === "Enter"
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                >
                  <AckDeliveryFields
                    workspaceId={workspaceId}
                    settings={settings}
                    value={value}
                    edit={edit}
                  />
                  <AckTemplateFields
                    settings={settings}
                    subject={value.subject}
                    body={value.body}
                    edit={edit}
                    dirty={form.formState.isDirty}
                  />
                  {Object.keys(form.formState.errors).length > 0 && (
                    <p role="alert" className="text-destructive">
                      {t("settings-conversations.email.autoAck.error")}
                    </p>
                  )}
                </Fieldset>
              );
            }}
          </PortalForm>
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}
