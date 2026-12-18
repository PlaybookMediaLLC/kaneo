import { it, expect, vi } from "vite-plus/test";
import { fireEvent, waitFor } from "@testing-library/react";
import { renderComponent } from "../../test/render";
import { fill, press } from "../../test/actions";
import { updateConversationViewFixture } from "../../api/team/update-conversation-view.fixture";
import { SavedFilterForm } from "./saved-filter-form";
it("edits the saved source and waiting rules", async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const view = renderComponent(
    <SavedFilterForm
      view={updateConversationViewFixture.ok()}
      people={[]}
      save={save}
    />,
  );
  fill("Source", "email");
  fireEvent.click(view.getByRole("checkbox", { name: "Waiting for a reply" }));
  press("Save view");
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      sort: "recent",
      filters: {
        rules: [
          { field: "source", value: "email" },
          { field: "waiting", value: true },
        ],
      },
    }),
  );
});
