import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { entry, now } from "../overview.fixture";
import { FeedbackRow } from "./feedback-row";
it("leaves modifier clicks alone and previews ordinary clicks", () => {
  const preview = vi.fn();
  const view = renderComponent(
    teamElement(
      <table>
        <tbody>
          <FeedbackRow
            row={entry}
            current={null}
            status={{ progress: 0 }}
            shown={["comments"]}
            active={false}
            setActive={vi.fn()}
            preview={preview}
            now={now}
            refresh={vi.fn()}
          />
        </tbody>
      </table>,
    ),
  );
  const link = view.getByRole("link", { name: "CSV export" });
  // Cancel the browser navigation after the router has handled the modifier click.
  document.addEventListener("click", (event) => event.preventDefault(), {
    once: true,
  });
  fireEvent.click(link, { metaKey: true });
  expect(preview).not.toHaveBeenCalled();
  fireEvent.click(link);
  expect(preview).toHaveBeenCalledWith("post_1");
});
