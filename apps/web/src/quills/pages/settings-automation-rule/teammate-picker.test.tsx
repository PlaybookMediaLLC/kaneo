import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeammatePicker } from "./teammate-picker";

it("searches beyond a partial roster only after the user asks", async () => {
  const api = mockApi();
  const onChange = vi.fn();
  const view = renderPage(
    () => (
      <TeammatePicker
        value=""
        items={[{ id: "p1", label: "Ana" }]}
        onChange={onChange}
      />
    ),
    meta,
  );
  fireEvent.click(view.getByRole("button"));
  await view.findByRole("option", { name: "Ana" });
  expect(api.calls()).toHaveLength(0);
  api.reply({ items: [{ id: "p101", name: "Zoe" }], nextOffset: null });
  fireEvent.change(view.getByRole("combobox"), { target: { value: "Zoe" } });
  fireEvent.click(await view.findByRole("option", { name: "Zoe" }));
  expect(onChange).toHaveBeenCalledWith("p101");
  expect(new URL(api.calls()[0].url).searchParams.get("search")).toBe("Zoe");
});
