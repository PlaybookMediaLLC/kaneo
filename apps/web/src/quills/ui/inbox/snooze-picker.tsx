import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogPanel,
  Input,
} from "../upstream";
import { parseWakeTime, snoozeOptions, wakeLabel } from "./snooze-time";

export function SnoozePicker({
  onClose,
  onSelect,
  disabled,
}: {
  onClose: () => void;
  onSelect: (until: string | null) => void;
  disabled: boolean;
}) {
  const { t, i18n } = useTranslation("quills");
  const [now, setNow] = useState(() => new Date());
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const target = parseWakeTime(text || date, now);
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
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (target) choose(target);
            }}
          >
            <Input
              ref={field}
              aria-label={t("team-conversations.wake.type")}
              placeholder={t("team-conversations.wake.type")}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setDate("");
              }}
            />
            <label className="grid gap-1 text-sm">
              {t("team-conversations.wake.pick")}
              <Input
                type="datetime-local"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setText("");
                }}
              />
            </label>
            {text || date ? (
              target ? (
                <Button type="submit" className="w-full" disabled={disabled}>
                  {t("team-conversations.wake.confirm", {
                    time: wakeLabel(target, i18n.language),
                  })}
                </Button>
              ) : (
                <p role="alert" className="text-sm text-destructive">
                  {t("team-conversations.wake.invalid")}
                </p>
              )
            ) : null}
          </form>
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
