import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ComposerDraftWarnings } from "./composer-draft-warnings";

it("renders draft warning messages inside a status banner and hides when empty", () => {
  const empty = renderComponent(<ComposerDraftWarnings warnings={[]} />);
  expect(empty.queryByRole("status")).toBeNull();
  empty.unmount();

  const view = renderComponent(
    <ComposerDraftWarnings
      warnings={[
        {
          kind: "missing_attachment",
          message: "Mentioned attachment missing.",
        },
      ]}
    />,
  );
  expect(view.getByRole("status")).toHaveTextContent(
    "Mentioned attachment missing.",
  );
});
