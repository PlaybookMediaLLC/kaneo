import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getEmailAutoAckFixture } from "../../../api/team/get-email-auto-ack.fixture";
import { renderComponent } from "../../../test/render";
import { AckDeliveryFields } from "./ack-delivery-fields";
it("lets an admin turn off a previously saved outside-hours rule after disabling the schedule", () => {
  const edit = vi.fn();
  const settings = getEmailAutoAckFixture.ok({
    officeHoursEnabled: false,
    onlyOutsideOfficeHours: true,
  });
  const view = renderComponent(
    <AckDeliveryFields
      workspaceId="workspace_1"
      settings={settings}
      value={settings}
      edit={edit}
    />,
  );
  fireEvent.click(
    view.getByRole("switch", { name: "Only outside office hours" }),
  );
  expect(edit).toHaveBeenCalledWith({ onlyOutsideOfficeHours: false });
});
