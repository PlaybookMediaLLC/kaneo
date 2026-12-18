import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { problemOf } from "../../../core/problem-of";
import { useUpdateMailbox } from "../../../hooks/team/use-update-mailbox";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
  Switch,
  toast,
} from "../../../ui/upstream";
import { MailboxHealthSummary } from "./mailbox-health-summary";
import type { MailboxItem } from "./mailbox-row";

export interface MailboxSettingsDialogProps {
  workspaceId: string;
  mailbox: MailboxItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function parseOptionalMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseAliases(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function validateAlertWindow(stall: number | null, noInbound: number | null) {
  if (stall !== null && (stall < 15 || stall > 10080)) {
    return "settings-conversations.email.mailboxes.stallInvalid" as const;
  }
  if (noInbound !== null && (noInbound < 30 || noInbound > 10080)) {
    return "settings-conversations.email.mailboxes.noInboundInvalid" as const;
  }
  return null;
}

function buildMailboxSettingsJson(args: {
  stallMinutes: string;
  noInboundMinutes: string;
  respectOfficeHours: boolean;
  aliasesText: string;
}) {
  const syncStallAlertMinutes = parseOptionalMinutes(args.stallMinutes);
  const noInboundAlertMinutes = parseOptionalMinutes(args.noInboundMinutes);
  const invalidKey = validateAlertWindow(
    syncStallAlertMinutes,
    noInboundAlertMinutes,
  );
  if (invalidKey) return { invalidKey } as const;
  return {
    json: {
      syncStallAlertMinutes,
      noInboundAlertMinutes,
      noInboundRespectOfficeHours: args.respectOfficeHours,
      aliases: parseAliases(args.aliasesText),
    },
  } as const;
}

function useMailboxSettingsForm(
  workspaceId: string,
  mailbox: MailboxItem,
  onSaved: () => void,
) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const update = useUpdateMailbox(team.viewer);
  const [fields, setFields] = useState({
    stallMinutes: String(mailbox.syncStallAlertMinutes ?? 60),
    noInboundMinutes:
      mailbox.noInboundAlertMinutes != null
        ? String(mailbox.noInboundAlertMinutes)
        : "",
    respectOfficeHours: mailbox.noInboundRespectOfficeHours,
    aliasesText: mailbox.aliases.join(", "),
  });
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const built = buildMailboxSettingsJson(fields);
    if ("invalidKey" in built && built.invalidKey) {
      return void setError(t(built.invalidKey));
    }
    if (!("json" in built) || !built.json) return;
    const problem = await problemOf(
      update.mutateAsync({
        param: { workspaceId, mailboxId: mailbox.id },
        json: built.json,
      }),
    );
    if (problem) {
      return void setError(
        problem.detail || t("settings-conversations.email.failed"),
      );
    }
    toast.success(t("settings-conversations.email.mailboxes.settingsSaved"));
    onSaved();
  };

  return {
    ...fields,
    setStallMinutes: (stallMinutes: string) =>
      setFields((prev) => ({ ...prev, stallMinutes })),
    setNoInboundMinutes: (noInboundMinutes: string) =>
      setFields((prev) => ({ ...prev, noInboundMinutes })),
    setRespectOfficeHours: (respectOfficeHours: boolean) =>
      setFields((prev) => ({ ...prev, respectOfficeHours })),
    setAliasesText: (aliasesText: string) =>
      setFields((prev) => ({ ...prev, aliasesText })),
    error,
    pending: update.isPending,
    handleSave,
  };
}

/** Health diagnostics + stall/no-inbound alert thresholds & aliases configuration for a connected mailbox (#301). */
export function MailboxSettingsDialog({
  workspaceId,
  mailbox,
  open,
  onOpenChange,
}: MailboxSettingsDialogProps) {
  const { t } = useTranslation("quills");
  const stallId = useId();
  const noInboundId = useId();
  const aliasesId = useId();
  const form = useMailboxSettingsForm(workspaceId, mailbox, () =>
    onOpenChange(false),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("settings-conversations.email.mailboxes.settingsTitle", {
              email: mailbox.emailAddress,
            })}
          </DialogTitle>
          <DialogDescription>
            {t("settings-conversations.email.mailboxes.settingsText")}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => void form.handleSave(e)}
          className="space-y-4 px-6 pb-6"
        >
          <MailboxHealthSummary mailbox={mailbox} />
          <div className="grid gap-1.5">
            <Label htmlFor={stallId}>
              {t("settings-conversations.email.mailboxes.stallAlertLabel")}
            </Label>
            <Input
              id={stallId}
              type="number"
              min={15}
              max={10080}
              placeholder="60"
              value={form.stallMinutes}
              onChange={(e) => form.setStallMinutes(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={noInboundId}>
              {t("settings-conversations.email.mailboxes.noInboundAlertLabel")}
            </Label>
            <Input
              id={noInboundId}
              type="number"
              min={30}
              max={10080}
              placeholder={t(
                "settings-conversations.email.mailboxes.disabledPlaceholder",
              )}
              value={form.noInboundMinutes}
              onChange={(e) => form.setNoInboundMinutes(e.target.value)}
            />
          </div>
          <Label className="gap-2 text-xs font-normal text-muted-foreground">
            <Switch
              checked={form.respectOfficeHours}
              onCheckedChange={form.setRespectOfficeHours}
            />
            {t("settings-conversations.email.mailboxes.respectOfficeHours")}
          </Label>
          <div className="grid gap-1.5">
            <Label htmlFor={aliasesId}>
              {t("settings-conversations.email.mailboxes.aliasesLabel")}
            </Label>
            <Input
              id={aliasesId}
              type="text"
              placeholder="help@acme.com, billing@acme.com"
              value={form.aliasesText}
              onChange={(e) => form.setAliasesText(e.target.value)}
            />
          </div>
          {form.error ? (
            <p role="alert" className="text-xs text-destructive">
              {form.error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("core.cancel")}
            </Button>
            <Button type="submit" loading={form.pending}>
              {t("core.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
