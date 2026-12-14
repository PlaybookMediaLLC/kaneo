import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../core/types";
import { PortalForm } from "../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  Textarea,
} from "../../ui/upstream";
import type { CreateReleaseValues } from "./release-types";

export type { CreateReleaseValues };

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  notes: z.string().max(2000),
});

type FormValues = z.infer<typeof schema>;

export interface CreateReleaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: CreateReleaseValues) => Promise<PortalProblem | void>;
}

export function CreateReleaseDialog({
  open,
  onOpenChange,
  onSubmit,
}: CreateReleaseDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t("qa-releases.releases.createDialog.title")}
          </DialogTitle>
          <DialogDescription>
            {t("qa-releases.releases.createDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <PortalForm<FormValues>
            schema={schema}
            defaultValues={{ name: "", notes: "" }}
            submitKey="qa-releases.releases.createDialog.submit"
            resetOnSuccess
            className="max-w-none gap-4 py-0"
            onSubmit={(values) =>
              onSubmit({
                name: values.name.trim(),
                notes: values.notes.trim() || null,
              })
            }
            footer={(form) => (
              <DialogFooter className="ms-auto border-0 p-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={form.formState.isSubmitting}
                  onClick={() => onOpenChange(false)}
                >
                  {t("qa-releases.common.cancel")}
                </Button>
              </DialogFooter>
            )}
          >
            {(form) => {
              const nameError = form.formState.errors.name?.message;
              const notesError = form.formState.errors.notes?.message;
              return (
                <div className="space-y-4">
                  <Field invalid={Boolean(nameError)}>
                    <FieldLabel htmlFor={`${id}-name`}>
                      {t("qa-releases.releases.createDialog.nameLabel")}
                    </FieldLabel>
                    <Input
                      id={`${id}-name`}
                      maxLength={120}
                      aria-invalid={Boolean(nameError)}
                      placeholder={t(
                        "qa-releases.releases.createDialog.namePlaceholder",
                      )}
                      {...form.register("name")}
                    />
                    {nameError ? (
                      <p role="alert" className="text-xs text-destructive">
                        {String(nameError)}
                      </p>
                    ) : null}
                  </Field>
                  <Field invalid={Boolean(notesError)}>
                    <FieldLabel htmlFor={`${id}-notes`}>
                      {t("qa-releases.releases.createDialog.notesLabel")}
                    </FieldLabel>
                    <Textarea
                      id={`${id}-notes`}
                      rows={3}
                      maxLength={2000}
                      aria-invalid={Boolean(notesError)}
                      placeholder={t(
                        "qa-releases.releases.createDialog.notesPlaceholder",
                      )}
                      {...form.register("notes")}
                    />
                    {notesError ? (
                      <p role="alert" className="text-xs text-destructive">
                        {String(notesError)}
                      </p>
                    ) : null}
                  </Field>
                </div>
              );
            }}
          </PortalForm>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
