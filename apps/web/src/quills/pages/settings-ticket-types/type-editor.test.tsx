import { TypeEditor } from "./type-editor";
import { mockApi } from "../../test/mock-api";
import { fill, press } from "../../test/actions";
import { teamElement, renderComponent } from "../../test/render";
import { it, vi, expect } from "vite-plus/test";
it("refuses an incomplete new field", async () => {
  const api = mockApi();
  const v = renderComponent(teamElement(<TypeEditor close={vi.fn()} />));
  press("Add field");
  fill("Name", "Example");
  press("Save changes");
  await v.findByRole("alert");
  expect(api.calls()).toHaveLength(0);
});
