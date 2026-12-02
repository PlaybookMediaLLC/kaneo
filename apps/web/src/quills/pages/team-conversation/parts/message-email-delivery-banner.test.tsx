import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MessageEmailDeliveryBanner } from "./message-email-delivery-banner";

describe("MessageEmailDeliveryBanner", () => {
  it("renders alert with error text and triggers retry only when editable", () => {
    const onRetry = vi.fn();
    const view = renderComponent(
      <MessageEmailDeliveryBanner
        errorText="SMTP 550 mailbox unavailable"
        canRetry
        retrying={false}
        onRetry={onRetry}
      />,
    );
    expect(view.getByRole("alert")).toHaveTextContent(
      "SMTP 550 mailbox unavailable",
    );
    fireEvent.click(view.getByRole("button", { name: "Retry send" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hides retry button for read-only viewers", () => {
    const view = renderComponent(
      <MessageEmailDeliveryBanner
        errorText={null}
        canRetry={false}
        retrying={false}
        onRetry={vi.fn()}
      />,
    );
    expect(view.getByRole("alert")).toBeVisible();
    expect(view.queryByRole("button", { name: "Retry send" })).toBeNull();
  });
});
