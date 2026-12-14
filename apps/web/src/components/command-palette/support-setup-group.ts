import type { TFunction } from "i18next";

export type SupportSetupCommand = {
  value: string;
  label: string;
  onRun: () => void;
};

export type SupportSetupGroup = {
  value: string;
  label: string;
  items: SupportSetupCommand[];
};

type NavigateFn = (opts: {
  to: string;
  search?: Record<string, string>;
  hash?: string;
}) => unknown;

export function buildSupportSetupGroups(
  workspaceId: string | undefined,
  canManageQuills: boolean,
  navigate: NavigateFn,
  t: TFunction,
): SupportSetupGroup[] {
  if (!workspaceId || !canManageQuills) return [];
  const base = `/feedback/${encodeURIComponent(workspaceId)}`;
  const go = (path: string, hash?: string) => () => {
    void navigate({ to: `${base}${path}`, search: { from: "setup" }, hash });
  };
  return [
    {
      value: "support-setup",
      label: t("navigation:commandPalette.supportSetup"),
      items: [
        {
          value: "quills-connect-email",
          label: t("navigation:commandPalette.connectEmail"),
          onRun: go("/settings/conversations/email", "inbound"),
        },
        {
          value: "quills-verify-domain",
          label: t("navigation:commandPalette.verifySendingDomain"),
          onRun: go("/settings/conversations/email", "domains"),
        },
        {
          value: "quills-install-widget",
          label: t("navigation:commandPalette.installWidget"),
          onRun: go("/share", "widget-embed"),
        },
        {
          value: "quills-publish-article",
          label: t("navigation:commandPalette.publishHelpArticle"),
          onRun: go("/knowledge"),
        },
      ],
    },
  ];
}
