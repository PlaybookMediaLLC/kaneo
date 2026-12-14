import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetConnectorResponse } from "../../../api/team/connectors";
import {
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import {
  ConnectorFormFields,
  type ConnectorFormValues,
} from "./connector-form-fields";

export interface ConnectorDialogProps {
  open: boolean;
  connector: GetConnectorResponse | null;
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ConnectorFormValues) => Promise<void>;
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
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: ConnectorDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [values, setValues] = useState<ConnectorFormValues>(() =>
    initialValues(connector),
  );

  useEffect(() => {
    if (open) setValues(initialValues(connector));
  }, [open, connector]);

  const needsToken =
    !connector &&
    values.authMode === "bearer" &&
    values.bearerToken.trim().length === 0;
  const canSubmit =
    values.name.trim().length > 0 &&
    values.url.trim().startsWith("https://") &&
    !needsToken &&
    !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onSubmit({
      ...values,
      name: values.name.trim(),
      url: values.url.trim(),
      bearerToken: values.bearerToken.trim(),
    });
  };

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
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <ConnectorFormFields
              id={id}
              isEditing={Boolean(connector)}
              hasSecret={Boolean(connector?.hasSecret)}
              values={values}
              onChange={setValues}
            />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t("ai-studio.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {saving
                ? t("ai-studio.common.saving")
                : t("ai-studio.common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
