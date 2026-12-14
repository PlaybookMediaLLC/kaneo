import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type {
  ConnectorFormValues,
  GetConnectorResponse,
} from "../connector.type";
import { ConnectorFormFields } from "./connector-form-fields";

function makeConnectorSchema(isEditing: boolean) {
  return z
    .object({
      name: z.string().trim().min(1).max(80),
      url: z
        .string()
        .trim()
        .refine((value) => value.startsWith("https://")),
      authMode: z.enum(["none", "bearer", "oauth"]),
      bearerToken: z.string(),
      clearBearerToken: z.boolean(),
      enabled: z.boolean(),
      assignments: z.object({
        agent: z.boolean(),
        copilot: z.boolean(),
      }),
    })
    .superRefine((data, ctx) => {
      if (
        !isEditing &&
        data.authMode === "bearer" &&
        data.bearerToken.trim().length === 0
      ) {
        ctx.addIssue({
          code: "too_small",
          minimum: 1,
          origin: "string",
          path: ["bearerToken"],
        });
      }
    });
}

export interface ConnectorDialogProps {
  open: boolean;
  connector: GetConnectorResponse | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ConnectorFormValues) => Promise<PortalProblem | void>;
}

function initialValues(
  connector: GetConnectorResponse | null,
): ConnectorFormValues {
  if (!connector) {
    return {
      name: "",
      url: "",
      authMode: "none",
      bearerToken: "",
      clearBearerToken: false,
      enabled: true,
      assignments: { agent: false, copilot: true },
    };
  }
  return {
    name: connector.name,
    url: connector.url,
    authMode: connector.authMode,
    bearerToken: "",
    clearBearerToken: false,
    enabled: connector.enabled,
    assignments: { ...connector.assignments },
  };
}

export function ConnectorDialog({
  open,
  connector,
  onOpenChange,
  onSubmit,
}: ConnectorDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const isEditing = Boolean(connector);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {connector
              ? t("ai-studio.connectors.editTitle")
              : t("ai-studio.connectors.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel>
          {open ? (
            <PortalForm<ConnectorFormValues>
              key={connector?.id ?? "new"}
              schema={makeConnectorSchema(isEditing)}
              defaultValues={initialValues(connector)}
              submitKey="ai-studio.common.save"
              className="max-w-none py-0"
              onSubmit={(values) =>
                onSubmit({
                  ...values,
                  name: values.name.trim(),
                  url: values.url.trim(),
                  bearerToken: values.bearerToken.trim(),
                })
              }
              footer={(form) => (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={form.formState.isSubmitting}
                  onClick={() => onOpenChange(false)}
                >
                  {t("ai-studio.common.cancel")}
                </Button>
              )}
            >
              {(form) => (
                <ConnectorFormFields
                  id={id}
                  isEditing={isEditing}
                  hasSecret={Boolean(connector?.hasSecret)}
                  errors={{
                    name: form.formState.errors.name?.message,
                    url: form.formState.errors.url?.message,
                    bearerToken: form.formState.errors.bearerToken?.message,
                  }}
                  values={form.watch()}
                  onChange={(next) => {
                    form.setValue("name", next.name, { shouldDirty: true });
                    form.setValue("url", next.url, { shouldDirty: true });
                    form.setValue("authMode", next.authMode, {
                      shouldDirty: true,
                    });
                    form.setValue("bearerToken", next.bearerToken, {
                      shouldDirty: true,
                    });
                    form.setValue("clearBearerToken", next.clearBearerToken, {
                      shouldDirty: true,
                    });
                    form.setValue("enabled", next.enabled, {
                      shouldDirty: true,
                    });
                    form.setValue("assignments", next.assignments, {
                      shouldDirty: true,
                    });
                  }}
                />
              )}
            </PortalForm>
          ) : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
