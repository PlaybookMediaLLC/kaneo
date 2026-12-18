import { ListChecks } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import type { useReplyFollowUps } from "../use-reply-follow-ups";
export interface FollowUpButtonProps {
  followUps: ReturnType<typeof useReplyFollowUps>;
  busy: boolean;
}
export function FollowUpButton({ followUps, busy }: FollowUpButtonProps) {
  const { t } = useTranslation("quills");
  return (
    <IconButton
      label={t("support-ops.followUps.title")}
      disabled={busy || !followUps.config}
      onClick={() => followUps.setEditing(true)}
    >
      <ListChecks aria-hidden />
    </IconButton>
  );
}
