import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { getEmailAutoAckFixture } from "../../../api/team/get-email-auto-ack.fixture";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { AutoAckSection } from "./auto-ack-section";
it("restores the previous draft and prevents an empty active template", async () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(
      <AutoAckSection
        workspaceId="workspace_1"
        settings={getEmailAutoAckFixture.ok({
          enabled: true,
          body: "Good day",
        })}
      />,
    ),
  );
  const body = view.getByLabelText("Acknowledgement message");
  fireEvent.change(body, { target: { value: "   " } });
  fireEvent.click(view.getByRole("button", { name: "Save acknowledgement" }));
  await waitFor(() => expect(view.getByRole("alert")).toBeVisible());
  expect(api.calls("setQuillsEmailAutoAck")).toHaveLength(0);
  fireEvent.click(view.getByRole("button", { name: "Discard changes" }));
  expect(view.getByLabelText("Acknowledgement message")).toHaveValue(
    "Good day",
  );
});
