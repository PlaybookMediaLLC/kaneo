import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MagicLinkMessages } from "./magic-link-messages";
it("renders email attachments without leaking the bearer URL in the referrer", () => {
  const view = renderComponent(
    <MagicLinkMessages
      workspaceName="Acme"
      messages={[
        {
          id: "m1",
          fromVisitor: false,
          senderType: "agent",
          authorName: "Ada",
          content: "Attached",
          createdAt: "2026-01-01T00:00:00Z",
          attachments: [
            {
              fileId: "f1",
              name: "Example",
              contentType: "image/png",
              size: 10,
              downloadPath: "/api/quills-public/w1/media/test-token",
            },
          ],
        },
      ]}
    />,
  );
  expect(view.getByText("Attached")).toBeVisible();
  expect(view.getByRole("img", { name: "Example" })).toHaveAttribute(
    "referrerpolicy",
    "no-referrer",
  );
  expect(view.getByRole("link")).toHaveAttribute("rel", "noreferrer");
});
