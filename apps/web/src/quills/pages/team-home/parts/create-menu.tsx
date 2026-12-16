import { Link } from "@tanstack/react-router";
import {
  Plus,
  ChevronDown,
  MessageCircle,
  Lightbulb,
  BookOpen,
  Megaphone,
  Ticket,
  Rocket,
  Activity,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import {
  Button,
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "../../../ui/upstream";
import type { SetupModules } from "./setup-checklist";

export function CreateMenu({ modules }: { modules?: SetupModules }) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions } = useTeamRuntime();
  const canStartEditor = permissions.create && permissions.update;
  const options = [
    [
      modules?.supportInbox && permissions.update,
      "/conversations/open",
      t("team.desk.newConversation"),
      MessageCircle,
      true,
    ],
    [
      modules?.feedback && permissions.create,
      "/posts",
      t("team.newRequest"),
      Lightbulb,
      true,
    ],
    [
      modules?.supportTickets && permissions.create,
      "/tickets",
      t("team.desk.newTicket"),
      Ticket,
      true,
    ],
    [
      modules?.helpCenter && canStartEditor,
      "/help-center/new",
      t("team-help-center.newArticle"),
      BookOpen,
      false,
    ],
    [
      modules?.changelog && canStartEditor,
      "/changelog/new",
      t("team-changelog.newEntry"),
      Megaphone,
      false,
    ],
    [
      modules?.changelog && permissions.manageSettings,
      "/releases",
      t("team.desk.newRelease"),
      Rocket,
      true,
    ],
    [
      modules?.statusPage && permissions.create,
      "/status-page",
      t("team.desk.newIncident"),
      Activity,
      true,
    ],
  ] as const;
  const actions = options.filter(([enabled]) => enabled);
  if (!actions.length) return null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            size="sm"
            className="desk-primary"
            aria-label={t("team.desk.create")}
          />
        }
      >
        <Plus aria-hidden />
        {t("team.desk.create")}
        <ChevronDown aria-hidden className="desk-tool-label" />
      </MenuTrigger>
      <MenuPopup align="end">
        {actions.map(([, path, label, Icon, compose]) => (
          <MenuItem
            key={path}
            render={
              <Link
                to={teamHref(workspaceId, path)}
                search={compose ? { new: true } : undefined}
              />
            }
          >
            <Icon aria-hidden />
            {label}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
