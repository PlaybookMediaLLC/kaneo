import { createElement, type ComponentProps } from "react";
import { StatusChangeEmail } from "../../src/quills/templates/status-change";

export default function Preview(
  props: ComponentProps<typeof StatusChangeEmail>,
) {
  return createElement(StatusChangeEmail, props);
}

Preview.PreviewProps = {
  organizationName: "Acme",
  unsubscribeUrl: "https://app.usealbus.app/settings/notifications/unsubscribe",
  preferencesUrl: "https://app.usealbus.app/settings/notifications",
  postTitle: "Add calendar subscriptions",
  postUrl: "https://app.usealbus.app/feedback/calendar-subscriptions",
  previousStatus: "planned",
  newStatus: "in_progress",
} satisfies ComponentProps<typeof StatusChangeEmail>;
