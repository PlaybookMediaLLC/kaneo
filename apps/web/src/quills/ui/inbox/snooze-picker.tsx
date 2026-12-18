import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { PortalForm } from "../portal-form";
import {
  Button,
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogPanel,
  Input,
  Label,
} from "../upstream";
import { parseWakeTime, snoozeOptions, wakeLabel } from "./snooze-time";

const wakeSchema = z.object({ text: z.string(), date: z.string() });

export interface SnoozePickerProps {
  onClose: () => void;
  onSelect: (until: string | null) => void;
  disabled: boolean;
}

export function SnoozePicker({
  onClose,
  onSelect,
  disabled,
}: SnoozePickerProps) {
  const { t, i18n } = useTranslation("quills");
  const [now, setNow] = useState(() => new Date());
  const field = useRef<HTMLInputElement>(null);
  const readTime = ({ text, date }: z.infer<typeof wakeSchema>) =>
    parseWakeTime(text || date, now);
  const choose = (when: Date | null) => {
    if (disabled) return;
    if (when && when.getTime() <= Date.now()) {
      setNow(new Date());
      return;
    }
    onSelect(when?.toISOString() ?? null);
    onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup instant initialFocus={field} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("team-conversations.snooze")}</DialogTitle>
        </DialogHeader>
        <DialogPanel className="space-y-3">
          <PortalForm
            className="gap-2 py-0"
            schema={wakeSchema}
            defaultValues={{ text: "", date: "" }}
            submitKey="team-conversations.wake.confirm"
            submitParams={(form) => {
              const target = readTime(form.watch());
              return target && !disabled
                ? { time: wakeLabel(target, i18n.language) }
                : null;
            }}
            onSubmit={async (values) => {
              const target = readTime(values);
              if (target) choose(target);
            }}
          >
            {(form) => {
              const values = form.watch();
              const invalid =
                Boolean(values.text || values.date) && !readTime(values);
              return (
                <div className="space-y-2">
                  <Input
                    ref={field}
                    disabled={disabled}
                    aria-label={t("team-conversations.wake.type")}
                    aria-invalid={invalid && Boolean(values.text)}
                    placeholder={t("team-conversations.wake.type")}
                    value={values.text}
                    onChange={(event) => {
                      form.setValue("text", event.target.value);
                      form.setValue("date", "");
                    }}
                  />
                  <Label className="grid gap-1 font-normal">
                    {t("team-conversations.wake.pick")}
                    <Input
                      type="datetime-local"
                      disabled={disabled}
                      aria-invalid={invalid && Boolean(values.date)}
                      value={values.date}
                      onChange={(event) => {
                        form.setValue("date", event.target.value);
                        form.setValue("text", "");
                      }}
                    />
                  </Label>
                  {invalid && (
                    <p role="alert" className="text-sm text-destructive">
                      {t("team-conversations.wake.invalid")}
                    </p>
                  )}
                </div>
              );
            }}
          </PortalForm>
          <div className="grid border-t pt-2">
            {snoozeOptions(now).map(([key, when]) => (
              <Button
                key={key}
                variant="ghost"
                disabled={disabled}
                className="justify-between"
                onClick={() => choose(when)}
              >
                {t(key)}
                <span className="text-xs text-muted-foreground">
                  {wakeLabel(when, i18n.language)}
                </span>
              </Button>
            ))}
            <Button
              variant="ghost"
              className="justify-start"
              disabled={disabled}
              onClick={() => choose(null)}
            >
              {t("team-conversations.wake.reply")}
            </Button>
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
