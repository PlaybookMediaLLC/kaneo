import { createElement, type ComponentProps } from "react";
import { ShippedEmail } from "../../src/quills/templates/shipped";

export default function Preview(props: ComponentProps<typeof ShippedEmail>) {
  return createElement(ShippedEmail, props);
}

Preview.PreviewProps = {
  organizationName: "Acme",
  unsubscribeUrl: "https://app.usealbus.app/settings/notifications/unsubscribe",
  preferencesUrl: "https://app.usealbus.app/settings/notifications",
  entryTitle: "Calendar subscriptions are here",
  entryUrl: "https://app.usealbus.app/changelog/calendar-subscriptions",
  requestTitle: "Add calendar subscriptions",
} satisfies ComponentProps<typeof ShippedEmail>;
