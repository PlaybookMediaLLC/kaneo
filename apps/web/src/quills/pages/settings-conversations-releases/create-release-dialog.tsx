import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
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

export interface CreateReleaseValues {
  name: string;
  notes: string | null;
}

export interface CreateReleaseDialogProps {
  open: boolean;
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: CreateReleaseValues) => Promise<void>;
}

export function CreateReleaseDialog({
  open,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: CreateReleaseDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setNotes("");
    }
  }, [open]);

  const canSubmit = name.trim().length > 0 && !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onSubmit({
      name: name.trim(),
      notes: notes.trim() || null,
    });
  };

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
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <Field>
              <FieldLabel htmlFor={`${id}-name`}>
                {t("qa-releases.releases.createDialog.nameLabel")}
              </FieldLabel>
              <Input
                id={`${id}-name`}
                required
                maxLength={120}
                placeholder={t(
                  "qa-releases.releases.createDialog.namePlaceholder",
                )}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-notes`}>
                {t("qa-releases.releases.createDialog.notesLabel")}
              </FieldLabel>
              <Textarea
                id={`${id}-notes`}
                rows={3}
                maxLength={2000}
                placeholder={t(
                  "qa-releases.releases.createDialog.notesPlaceholder",
                )}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t("qa-releases.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {saving
                ? t("qa-releases.releases.createDialog.submitting")
                : t("qa-releases.releases.createDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
