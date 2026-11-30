import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { RetentionSection } from "./retention-section";
it("hides controls when locked and loads privacy receipts only after expanding", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  api.reply({ items: [] });
  const view = renderComponent(<RetentionSection workspaceId="w1" locked />);
  expect(view.container).toBeEmptyDOMElement();
  expect(api.calls()).toHaveLength(0);
  view.rerender(<RetentionSection workspaceId="w1" locked={false} />);
  fireEvent.click(
    view.getByRole("button", { name: "Manage schedules & requests" }),
  );
  expect(await view.findByLabelText("Closed conversations (days)")).toHaveValue(
    90,
  );
});
