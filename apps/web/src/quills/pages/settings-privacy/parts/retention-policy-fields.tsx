import { useTranslation } from "react-i18next";
import type { useRetentionSection } from "../use-retention-section";
import { channelLabels } from "../retention-labels";
import { SettingSelect } from "../../../ui/setting-select";
import {
  Button,
  Input,
  SettingsRow,
  type RetentionChannel,
  type RetentionAction,
} from "../../../ui/upstream";
export interface RetentionPolicyFieldsProps {
  state: ReturnType<typeof useRetentionSection>;
}
export function RetentionPolicyFields({ state }: RetentionPolicyFieldsProps) {
  const { t } = useTranslation("quills");
  const {
    channel,
    setChannel,
    action,
    setAction,
    closedAfterDays,
    setClosedAfterDays,
    spamAfterDays,
    setSpamAfterDays,
    softDeletedAfterDays,
    setSoftDeletedAfterDays,
    aiLogsAfterDays,
    setAiLogsAfterDays,
    savePolicy,
  } = state;
  const CHANNELS = Object.keys(channelLabels) as RetentionChannel[];
  return (
    <>
      <SettingsRow
        title={t("settings-product.privacy.retentionChannel")}
        description={t("settings-product.privacy.retentionChannelText")}
      >
        <SettingSelect
          label={t("settings-product.privacy.retentionChannel")}
          value={channel}
          options={CHANNELS.map((ch) => ({
            value: ch,
            label: t(channelLabels[ch]),
          }))}
          onValueChange={async (value) => {
            setChannel(value as RetentionChannel);
          }}
        />
      </SettingsRow>
      <SettingsRow
        title={t("settings-product.privacy.retentionAction")}
        description={t("settings-product.privacy.retentionActionText")}
      >
        <SettingSelect
          label={t("settings-product.privacy.retentionAction")}
          value={action}
          options={[
            {
              value: "delete",
              label: t("settings-product.privacy.actions.delete"),
            },
            {
              value: "anonymize",
              label: t("settings-product.privacy.actions.anonymize"),
            },
          ]}
          onValueChange={async (value) => {
            setAction(value as RetentionAction);
          }}
        />
      </SettingsRow>
      <SettingsRow
        title={t("settings-product.privacy.closedAfterDays")}
        description={t("settings-product.privacy.daysHint")}
      >
        <Input
          type="number"
          min={1}
          max={3650}
          className="w-28"
          value={closedAfterDays}
          onChange={(e) => setClosedAfterDays(e.target.value)}
          aria-label={t("settings-product.privacy.closedAfterDays")}
        />
      </SettingsRow>
      <SettingsRow
        title={t("settings-product.privacy.spamAfterDays")}
        description={t("settings-product.privacy.daysHint")}
      >
        <Input
          type="number"
          min={1}
          max={3650}
          className="w-28"
          value={spamAfterDays}
          onChange={(e) => setSpamAfterDays(e.target.value)}
          aria-label={t("settings-product.privacy.spamAfterDays")}
        />
      </SettingsRow>
      <SettingsRow
        title={t("settings-product.privacy.softDeletedAfterDays")}
        description={t("settings-product.privacy.daysHint")}
      >
        <Input
          type="number"
          min={1}
          max={3650}
          className="w-28"
          value={softDeletedAfterDays}
          onChange={(e) => setSoftDeletedAfterDays(e.target.value)}
          aria-label={t("settings-product.privacy.softDeletedAfterDays")}
        />
      </SettingsRow>
      <SettingsRow
        title={t("settings-product.privacy.aiLogsAfterDays")}
        description={t("settings-product.privacy.daysHint")}
      >
        <Input
          type="number"
          min={1}
          max={3650}
          className="w-28"
          value={aiLogsAfterDays}
          onChange={(e) => setAiLogsAfterDays(e.target.value)}
          aria-label={t("settings-product.privacy.aiLogsAfterDays")}
        />
      </SettingsRow>
      <div className="flex justify-end px-4 py-3">
        <Button
          size="sm"
          disabled={savePolicy.isPending}
          onClick={() => void savePolicy.mutateAsync()}
        >
          {t("settings-product.privacy.saveRetention")}
        </Button>
      </div>
    </>
  );
}
