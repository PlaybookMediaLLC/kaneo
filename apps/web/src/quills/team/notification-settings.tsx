import { ArrowLeft } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { UpdateNotificationPreferencesRequest } from "../api/team/update-notification-preferences";
import { useGetNotificationPreferences } from "../hooks/team/use-get-notification-preferences";
import { useUpdateNotificationPreferences } from "../hooks/team/use-update-notification-preferences";
import { IconButton } from "../ui/inbox/icon-button";
import {
  Fieldset,
  FieldsetLegend,
  Label,
  PopoverTitle,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "../ui/upstream";
import { DesktopNotifications } from "./desktop-notifications";
import { effective, withCell, type Channel } from "./notification-cells";
import { useTeamRuntime } from "./runtime";
import { TeamStateView } from "./team-state-view";

const TYPES = [
  { type: "post_status_changed", labelKey: "team.notifications.statusChanges" },
  { type: "comment_created", labelKey: "team.notifications.comments" },
  {
    type: "conversation_assigned",
    labelKey: "team.notifications.conversationAssigned",
  },
  {
    type: "note_mention",
    labelKey: "team.notifications.conversationMention",
  },
  {
    type: "customer_reply_assigned",
    labelKey: "team.notifications.conversationReply",
  },
  { type: "ticket_assigned", labelKey: "team.notifications.ticketAssigned" },
  { type: "ticket_watch", labelKey: "team.notifications.ticketWatch" },
  { type: "promised_reply_breach", labelKey: "team.notifications.slaBreach" },
  { type: "mailbox_alert", labelKey: "team.notifications.mailboxAlert" },
  { type: "ai_budget_alert", labelKey: "team.notifications.aiBudgetAlert" },
] as const;

export interface NotificationSettingsProps {
  workspaceId: string;
  /** Goes back to the activity list. */
  onBack: () => void;
}

/**
 * The settings view of the bell: browser notifications, and the in-app and email switches of
 * the types that Quills sends today. A change saves at once.
 */
export function NotificationSettings({
  workspaceId,
  onBack,
}: NotificationSettingsProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const team = useTeamRuntime();
  const param = { workspaceId };
  const stored = useGetNotificationPreferences({ param }, team.viewer);
  const update = useUpdateNotificationPreferences(team.viewer);
  const data = stored.data;
  // The switches show a change while it saves. A failed save shows the stored values again.
  const shown = data && {
    ...data,
    ...(update.isPending ? update.variables?.json : undefined),
  };
  const save = (json: UpdateNotificationPreferencesRequest["json"]) =>
    update.mutate({ param, json });
  const rows = (channel: Channel) =>
    TYPES.map(({ type, labelKey }) => ({
      key: `${channel}-${type}`,
      label: t(labelKey),
      checked: shown ? effective(shown, type, channel) : false,
      // Mute stops all email, so the email types wait until it is off.
      disabled: channel === "email" && Boolean(shown?.emailMuted),
      change: (next: boolean) =>
        data && save({ matrix: withCell(data.matrix, type, channel, next) }),
    }));
  const groups = [
    { titleKey: "team.notifications.inApp", rows: rows("inApp") },
    {
      titleKey: "team.notifications.email",
      rows: [
        ...rows("email"),
        {
          key: "email-muted",
          label: t("team.notifications.muteEmail"),
          checked: Boolean(shown?.emailMuted),
          disabled: false,
          change: (next: boolean) => save({ emailMuted: next }),
        },
      ],
    },
    { titleKey: "team.notifications.slackDm", rows: rows("slackDm") },
    { titleKey: "team.notifications.push", rows: rows("push") },
  ];
  const digestFrequency =
    (shown as { digestFrequency?: "off" | "hourly" | "daily" } | undefined)
      ?.digestFrequency ?? "off";
  const digestOptions = [
    { value: "off", label: t("team.notifications.digestOff") },
    { value: "hourly", label: t("team.notifications.digestHourly") },
    { value: "daily", label: t("team.notifications.digestDaily") },
  ] as const;
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-1">
        <IconButton
          label={t("team.notifications.back")}
          autoFocus
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" />
        </IconButton>
        <PopoverTitle className="text-sm">
          {t("team.notifications.title")}
        </PopoverTitle>
      </div>
      <DesktopNotifications />
      <TeamStateView loading={stored.isLoading} problem={stored.error}>
        {groups.map((group) => (
          <Fieldset key={group.titleKey} className="grid max-w-none gap-1">
            <FieldsetLegend className="mb-1 text-xs font-medium text-muted-foreground">
              {t(group.titleKey)}
            </FieldsetLegend>
            {group.rows.map((row) => (
              <div key={row.key} className="flex items-center gap-3 py-1">
                <Label
                  htmlFor={id + row.key}
                  className="min-w-0 flex-1 font-normal"
                >
                  {row.label}
                </Label>
                <Switch
                  id={id + row.key}
                  checked={row.checked}
                  disabled={update.isPending || row.disabled}
                  onCheckedChange={(next) => void row.change(next)}
                />
              </div>
            ))}
          </Fieldset>
        ))}
        <div className="grid gap-1.5">
          <Label
            htmlFor={`${id}-digest`}
            className="text-xs font-medium text-muted-foreground"
          >
            {t("team.notifications.digest")}
          </Label>
          <Select
            items={digestOptions}
            value={digestFrequency}
            disabled={update.isPending || Boolean(shown?.emailMuted)}
            onValueChange={(next) => {
              if (next) {
                save({
                  digestFrequency: next as "off" | "hourly" | "daily",
                });
              }
            }}
          >
            <SelectTrigger id={`${id}-digest`} size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {digestOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {update.isError ? (
          <p role="alert" className="text-xs text-destructive-foreground">
            {t("team.notifications.saveFailed")}
          </p>
        ) : null}
      </TeamStateView>
    </div>
  );
}
