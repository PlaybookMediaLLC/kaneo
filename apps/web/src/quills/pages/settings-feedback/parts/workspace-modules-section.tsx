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
  title: string;
  description: string;
}> = [
  {
    key: "roadmap",
    title: "Roadmap",
    description: "Public and internal roadmap views.",
  },
  {
    key: "changelog",
    title: "Changelog",
    description: "Release notes and customer update announcements.",
  },
  {
    key: "helpCenter",
    title: "Help center",
    description: "Public knowledge base and article search.",
  },
  {
    key: "supportInbox",
    title: "Support inbox",
    description: "Shared mailbox, messenger, and team conversations.",
  },
  {
    key: "supportTickets",
    title: "Support tickets",
    description: "Structured ticket tracking and SLA workflows.",
  },
  {
    key: "statusPage",
    title: "Status page",
    description: "Public uptime status and incident updates.",
  },
  {
    key: "surveys",
    title: "Surveys",
    description: "In-app NPS, CSAT, and pulse surveys.",
  },
  {
    key: "ai",
    title: "AI assistant & copilot",
    description:
      "Turn off to disable all AI replies, copilot runs, and widget AI surfaces workspace-wide.",
  },
];

/** Per-module progressive enablement and AI kill switch (#307). */
export function WorkspaceModulesSection({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const qc = useQueryClient();
  const queryKey = ["quills", workspaceId, "settings", "labs"] as const;

  const labs = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["settings"][
        "labs"
      ].$get({
        param: { workspaceId },
      });
      if (!res.ok) throw new Error("Failed to load workspace modules");
      return res.json();
    },
    enabled: team.permissions.manageSettings,
  });

  if (!team.permissions.manageSettings || !labs.data) return null;

  return (
    <SettingsSection
      title={t("settings-product.modules.title", {
        defaultValue: "Workspace modules",
      })}
    >
      <SettingsCard>
        {MODULES.map((mod) => (
          <SettingSwitchRow
            key={mod.key}
            title={t(`settings-product.modules.${mod.key}.title`, {
              defaultValue: mod.title,
            })}
            description={t(`settings-product.modules.${mod.key}.description`, {
              defaultValue: mod.description,
            })}
            checked={Boolean(labs.data[mod.key])}
            onCheckedChange={async (checked) => {
              const res = await client["quills"][":workspaceId"]["settings"][
                "labs"
              ].$put({
                param: { workspaceId },
                json: { [mod.key]: checked },
              });
              if (!res.ok) {
                toast.error(
                  t("settings-product.modules.saveFailed", {
                    defaultValue: "Could not update module setting.",
                  }),
                );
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
