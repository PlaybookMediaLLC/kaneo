import { useTranslation } from "react-i18next";
import { problemOf } from "../../core/problem-of";
import { useUpdateMailbox } from "../../hooks/team/use-update-mailbox";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { MailboxItem } from "./parts/mailbox-row";

export interface MailboxSettingsValues {
  stallMinutes: string;
  noInboundMinutes: string;
  respectOfficeHours: boolean;
  aliasesText: string;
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

export function mailboxSettingsDefaults(
  mailbox: MailboxItem,
): MailboxSettingsValues {
  return {
    stallMinutes: String(mailbox.syncStallAlertMinutes ?? 60),
    noInboundMinutes:
      mailbox.noInboundAlertMinutes != null
        ? String(mailbox.noInboundAlertMinutes)
        : "",
    respectOfficeHours: mailbox.noInboundRespectOfficeHours,
    aliasesText: mailbox.aliases.join(", "),
  };
}

export function useSaveMailboxSettings(
  workspaceId: string,
  mailboxId: string,
  onSaved: () => void,
) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const update = useUpdateMailbox(team.viewer);

  return async (values: MailboxSettingsValues) => {
    const syncStallAlertMinutes = parseOptionalMinutes(values.stallMinutes);
    const noInboundAlertMinutes = parseOptionalMinutes(values.noInboundMinutes);
    const invalidKey = validateAlertWindow(
      syncStallAlertMinutes,
      noInboundAlertMinutes,
    );
    if (invalidKey) {
      return {
        kind: "invalid" as const,
        issues: [{ path: "", message: t(invalidKey) }],
      };
    }
    const problem = await problemOf(
      update.mutateAsync({
        param: { workspaceId, mailboxId },
        json: {
          syncStallAlertMinutes,
          noInboundAlertMinutes,
          noInboundRespectOfficeHours: values.respectOfficeHours,
          aliases: parseAliases(values.aliasesText),
        },
      }),
    );
    if (problem) return problem;
    toast.success(t("settings-conversations.email.mailboxes.settingsSaved"));
    onSaved();
    return undefined;
  };
}
