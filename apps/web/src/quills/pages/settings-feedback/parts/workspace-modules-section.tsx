import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { useTeamRuntime } from "../../../team/runtime";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { SettingsCard, SettingsSection, toast } from "../../../ui/upstream";

type ModuleKey =
  | "roadmap"
  | "changelog"
  | "helpCenter"
  | "supportInbox"
  | "supportTickets"
  | "statusPage"
  | "surveys"
  | "ai";

const MODULES: ReadonlyArray<{
  key: ModuleKey;
  titleKey: string;
  descKey: string;
}> = [
  {
    key: "roadmap",
    titleKey: "settings-product.modules.roadmapTitle",
    descKey: "settings-product.modules.roadmapDesc",
  },
  {
    key: "changelog",
    titleKey: "settings-product.modules.changelogTitle",
    descKey: "settings-product.modules.changelogDesc",
  },
  {
    key: "helpCenter",
    titleKey: "settings-product.modules.helpCenterTitle",
    descKey: "settings-product.modules.helpCenterDesc",
  },
  {
    key: "supportInbox",
    titleKey: "settings-product.modules.supportInboxTitle",
    descKey: "settings-product.modules.supportInboxDesc",
  },
  {
    key: "supportTickets",
    titleKey: "settings-product.modules.supportTicketsTitle",
    descKey: "settings-product.modules.supportTicketsDesc",
  },
  {
    key: "statusPage",
    titleKey: "settings-product.modules.statusPageTitle",
    descKey: "settings-product.modules.statusPageDesc",
  },
  {
    key: "surveys",
    titleKey: "settings-product.modules.surveysTitle",
    descKey: "settings-product.modules.surveysDesc",
  },
  {
    key: "ai",
    titleKey: "settings-product.modules.aiTitle",
    descKey: "settings-product.modules.aiDesc",
  },
];

export interface WorkspaceModulesSectionProps {
  workspaceId: string;
}

/** Per-module progressive enablement and AI kill switch (#307). */
export function WorkspaceModulesSection({
  workspaceId,
}: WorkspaceModulesSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const qc = useQueryClient();
  const queryKey = ["quills", workspaceId, "settings", "labs"] as const;

  const labs = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["settings"][
          "labs"
        ].$get({
          param: { workspaceId },
        });
        if (!res.ok) return null;
        return res.json();
      } catch {
        return null;
      }
    },
    enabled: team.permissions.manageSettings,
  });

  if (!team.permissions.manageSettings || !labs.data) return null;

  return (
    <SettingsSection title={t("settings-product.modules.title")}>
      <SettingsCard>
        {MODULES.map((mod) => (
          <SettingSwitchRow
            key={mod.key}
            title={t(mod.titleKey)}
            description={t(mod.descKey)}
            checked={Boolean(labs.data?.[mod.key])}
            onCheckedChange={async (checked) => {
              const res = await client["quills"][":workspaceId"]["settings"][
                "labs"
              ].$put({
                param: { workspaceId },
                json: { [mod.key]: checked },
              });
              if (!res.ok) {
                toast.error(t("settings-product.modules.saveFailed"));
                return;
              }
              await qc.invalidateQueries({ queryKey });
            }}
          />
        ))}
      </SettingsCard>
    </SettingsSection>
  );
}
