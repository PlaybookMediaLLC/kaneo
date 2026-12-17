import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderPage } from "../test/render";
import { meta } from "../pages/team-home/meta";
import { useViewPreference } from "./use-view-preference";
function Preference() {
  const [value, save] = useViewPreference("overview");
  return (
    <button type="button" onClick={() => save(value ? null : "product")}>
      {value ?? "default"}
    </button>
  );
}
it("isolates and resets layout choices per viewer and workspace", () => {
  const mine = renderPage(Preference, meta);
  fireEvent.click(mine.getByText("default"));
  mine.unmount();
  for (const option of [
    { workspaceId: "other" },
    { viewer: { kind: "user" as const, id: "other" } },
  ]) {
    const other = renderPage(Preference, meta, option);
    expect(other.getByText("default")).toBeVisible();
    other.unmount();
  }
  const back = renderPage(Preference, meta);
  fireEvent.click(back.getByText("product"));
  expect(back.getByText("default")).toBeVisible();
});
