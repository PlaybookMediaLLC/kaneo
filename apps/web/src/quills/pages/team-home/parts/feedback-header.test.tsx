import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { sample } from "../overview.fixture";
import { FeedbackHeader } from "./feedback-header";
it("adds a column while retaining the existing selection", async () => {
  const select = vi.fn();
  const view = renderComponent(
    teamElement(
      <FeedbackHeader
        feedback={sample.feedback}
        shown={["boardName"]}
        setVisible={select}
      />,
    ),
  );
  fireEvent.click(view.getByRole("button", { name: "Choose columns" }));
  fireEvent.click(
    await view.findByRole("menuitemcheckbox", { name: "Comments" }),
  );
  expect(select).toHaveBeenCalledWith("boardName,comments");
});
