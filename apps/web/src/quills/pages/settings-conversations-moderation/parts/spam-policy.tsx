import { useTranslation } from "react-i18next";
import type { GetSpamFilterConfigResponse } from "../../../api/team/get-spam-filter-config";
import type { UpdateSpamFilterConfigRequest } from "../../../api/team/update-spam-filter-config";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { SettingsCard } from "../../../ui/upstream";
import { problemOf } from "../../../core/problem-of";
import { SpamFilterForm } from "./spam-filter-form";
export type SpamPolicyProps = {
  config: GetSpamFilterConfigResponse;
  saveSpam: (json: UpdateSpamFilterConfigRequest["json"]) => Promise<unknown>;
};
export function SpamPolicy({ config, saveSpam }: SpamPolicyProps) {
  const { t } = useTranslation("quills");
  return (
    <SettingsCard>
      <SettingSwitchRow
        title={t("settings-conversations.moderation.classifier")}
        description={t("settings-conversations.moderation.classifierText")}
        checked={config.aiClassifier ?? false}
        onCheckedChange={async (aiClassifier) => {
          await saveSpam({ aiClassifier });
        }}
      />
      {config &&
        (["blockedDomains", "trustedSenders"] as const).map((key) => {
          const entries = config[key] ?? [];
          return (
            <SpamFilterForm
              domains={key === "blockedDomains"}
              key={key + ":" + entries.join(",")}
              senders={entries}
              onSubmit={(values) => problemOf(saveSpam({ [key]: values }))}
            />
          );
        })}
    </SettingsCard>
  );
}
