import { NotificationDefaultsSection } from "./notification-defaults-section";
import { ReopenPolicySection } from "./reopen-policy-section";

export interface ReopenAndNotificationsSectionProps {
  workspaceId: string;
  disabled: boolean;
}

/** Reopen window policy (#311) and workspace notification defaults (#321). */
export function ReopenAndNotificationsSection({
  workspaceId,
  disabled,
}: ReopenAndNotificationsSectionProps) {
  return (
    <>
      <ReopenPolicySection workspaceId={workspaceId} disabled={disabled} />
      <NotificationDefaultsSection
        workspaceId={workspaceId}
        disabled={disabled}
      />
    </>
  );
}
