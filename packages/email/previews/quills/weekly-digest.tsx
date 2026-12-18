import { createElement, type ComponentProps } from "react";
import { WeeklyDigestEmail } from "../../src/quills/templates/weekly-digest";

export default function Preview(
  props: ComponentProps<typeof WeeklyDigestEmail>,
) {
  return createElement(WeeklyDigestEmail, props);
}

Preview.PreviewProps = {
  organizationName: "Acme",
  unsubscribeUrl: "https://app.usealbus.app/settings/notifications/unsubscribe",
  myFeedbackUrl: "https://app.usealbus.app/my-feedback",
  items: [
    {
      title: "Add calendar subscriptions",
      status: "Planned",
      url: "https://app.usealbus.app/feedback/calendar-subscriptions",
    },
    {
      title: "Dark mode",
      status: "Complete",
      url: "https://app.usealbus.app/feedback/dark-mode",
    },
  ],
} satisfies ComponentProps<typeof WeeklyDigestEmail>;
