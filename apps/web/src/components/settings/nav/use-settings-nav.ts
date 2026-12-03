import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { buildSettingsNav } from "@/components/settings/nav/build-settings-nav";
import useAdminAccess from "@/hooks/queries/admin/use-admin-access";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useCanImport } from "@/hooks/use-can-import";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

export function useSettingsNav() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const { data: projects } = useGetProjects({
    workspaceId: workspace?.id ?? "",
  });
  const { data: config } = useGetConfig();
  const { permissions: adminPermissions } = useAdminAccess();
  const { canImport } = useCanImport();
  const { canReadRoles } = useWorkspacePermission();
  const showRoles = canReadRoles();

  return useMemo(
    () =>
      buildSettingsNav({
        t,
        workspaceName: workspace?.name,
        billingEnabled: Boolean(config?.billingEnabled),
        canImport,
        canReadRoles: showRoles,
        adminPermissions,
        projects: projects ?? [],
      }),
    [
      t,
      workspace?.name,
      config?.billingEnabled,
      canImport,
      showRoles,
      adminPermissions,
      projects,
    ],
  );
}
