import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ThreadViewersAvatars } from "./thread-viewers-avatars";
it("announces a replying teammate and renders nothing after they leave", () => {
  const view = renderComponent(
    <ThreadViewersAvatars
      viewers={[
        {
          principalId: "p",
          displayName: "Ada",
          avatarUrl: null,
          state: "replying",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ]}
    />,
  );
  expect(view.getByLabelText(/Ada.*replying/)).toBeVisible();
  view.rerender(<ThreadViewersAvatars viewers={[]} />);
  expect(view.container).toBeEmptyDOMElement();
});
