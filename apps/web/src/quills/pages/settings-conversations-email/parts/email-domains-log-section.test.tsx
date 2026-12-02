import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EmailDomainsLogSection } from "./email-domains-log-section";

describe("EmailDomainsLogSection", () => {
  it("renders empty states when there are no domains or delivery logs", () => {
    const view = renderComponent(
      <EmailDomainsLogSection workspaceId="ws_1" domains={[]} />,
    );
    expect(view.getByText(/No sending domains/i)).toBeVisible();
    expect(view.getByText(/No email yet/i)).toBeVisible();
  });

  it("renders recent delivery log entries with subject and status badge", () => {
    const view = renderComponent(
      <EmailDomainsLogSection
        workspaceId="ws_1"
        domains={[]}
        log={{
          items: [
            {
              id: "log_1",
              subject: "Invoice follow-up",
              address: "billing@acme.test",
              status: "delivered",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        }}
      />,
    );
    expect(view.getByText("Invoice follow-up")).toBeVisible();
    expect(view.getByText("delivered")).toBeVisible();
  });
});
