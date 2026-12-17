import { expect, it } from "vite-plus/test";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { useDashboardView } from "./use-dashboard-view";
import { createElement } from "react";

it("remembers scroll for the same viewer only", () => {
  function ScrollPage() {
    const { scroll } = useDashboardView(true);
    return createElement("div", { ref: scroll, role: "region" });
  }
  const first = renderPage(ScrollPage, meta);
  first.getByRole("region").scrollTop = 240;
  first.unmount();
  const other = renderPage(ScrollPage, meta, {
    viewer: { kind: "user", id: "second" },
  });
  expect(other.getByRole("region").scrollTop).toBe(0);
  other.unmount();
  const back = renderPage(ScrollPage, meta);
  expect(back.getByRole("region").scrollTop).toBe(240);
});
