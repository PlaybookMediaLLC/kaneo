import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { WebhookUrlField } from "./webhook-url-field";

describe("WebhookUrlField", () => {
  it("disables copy when no webhook path is available", () => {
    const view = renderComponent(<WebhookUrlField path={null} />);
    expect(view.getByRole("button", { name: /Copy/i })).toBeDisabled();
  });

  it("renders resolved webhook URL and enables copy", () => {
    const view = renderComponent(
      <WebhookUrlField path="https://api.example.com/webhooks/voice/ws1" />,
    );
    expect(view.getByLabelText(/Signed webhook URL/i)).toHaveValue(
      "https://api.example.com/webhooks/voice/ws1",
    );
    expect(view.getByRole("button", { name: /Copy/i })).toBeEnabled();
  });
});
