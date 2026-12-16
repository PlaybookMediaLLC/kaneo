import { Link } from "@tanstack/react-router";
import { Columns3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import {
  Button,
  Menu,
  MenuCheckboxItem,
  MenuPopup,
  MenuTrigger,
} from "../../../ui/upstream";
import { type Column, type Feedback, columns, keys } from "./feedback-columns";

export function FeedbackHeader({
  feedback,
  shown,
  setVisible,
}: {
  feedback: Feedback;
  shown: Column[];
  setVisible: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  return (
    <div className="desk-heading">
      <h2>{t("team.desk.feedback")}</h2>
      <div className="flex items-center gap-2">
        <Link
          to={teamHref(workspaceId, "/posts")}
          search={
            feedback.reviewStatusId
              ? { statusId: feedback.reviewStatusId }
              : undefined
          }
          className="desk-link"
        >
          {t("team.desk.viewAll", { count: feedback.reviewCount })}
        </Link>
        <Menu>
          <MenuTrigger
            render={
              <Button
                aria-label={t("team.desk.columns")}
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <Columns3 aria-hidden />
          </MenuTrigger>
          <MenuPopup align="end">
            {keys.map((key) => (
              <MenuCheckboxItem
                key={key}
                checked={shown.includes(key)}
                onCheckedChange={() =>
                  setVisible(
                    keys
                      .filter((k) =>
                        k === key ? !shown.includes(k) : shown.includes(k),
                      )
                      .join(","),
                  )
                }
              >
                {t(columns[key])}
              </MenuCheckboxItem>
            ))}
          </MenuPopup>
        </Menu>
      </div>
    </div>
  );
}
