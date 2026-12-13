import { useNavigate } from "@tanstack/react-router";
import { LifeBuoy, Settings, UserPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  openSupportWidget,
  useSupportWidgetUnreadCount,
} from "@/components/support/albus-support-widget";
import InviteTeamMemberModal from "@/components/team/invite-team-member-modal";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

export function NavSecondary() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: config } = useGetConfig();
  const { canInviteUsers } = useWorkspacePermission();
  const unreadCount = useSupportWidgetUnreadCount();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const supportEnabled = Boolean(config?.supportWidget?.workspace);

  return (
    <>
      <SidebarMenu className="gap-0.5">
        {canInviteUsers() && (
          <SidebarMenuItem>
            <SidebarMenuButton
              size="default"
              className="h-8 text-sm"
              onClick={() => setIsInviteOpen(true)}
            >
              <UserPlus aria-hidden="true" />
              <span>{t("navigation:sidebar.invitePeople")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        {supportEnabled && (
          <SidebarMenuItem>
            <SidebarMenuButton
              size="default"
              className="h-8 text-sm"
              onClick={() => openSupportWidget({ view: "messages" })}
            >
              <LifeBuoy aria-hidden="true" />
              <span className="flex-1">Help &amp; Feedback</span>
              {unreadCount > 0 ? (
                <span className="ml-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {unreadCount}
                </span>
              ) : null}
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        <SidebarMenuItem>
          <SidebarMenuButton
            size="default"
            className="h-8 text-sm"
            onClick={() =>
              navigate({ to: "/dashboard/settings/account/information" })
            }
          >
            <Settings aria-hidden="true" />
            <span>{t("navigation:userMenu.settings")}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>

      <InviteTeamMemberModal
        open={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
      />
    </>
  );
}
