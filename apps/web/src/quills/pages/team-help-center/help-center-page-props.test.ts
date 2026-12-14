import { describe, expect, it, vi } from "vite-plus/test";
import { buildHelpCenterNav } from "./help-center-page-props";

describe("buildHelpCenterNav", () => {
  it("patches URL search cleanly for all, category, trash, and redirects", () => {
    const patchSearch = vi.fn();
    const nav = buildHelpCenterNav({ patchSearch } as never);
    nav.selectTrash();
    expect(patchSearch).toHaveBeenCalledWith({
      categoryId: undefined,
      deleted: "true",
      tab: undefined,
    });
    nav.selectTab("redirects");
    expect(patchSearch).toHaveBeenCalledWith({
      categoryId: undefined,
      deleted: undefined,
      status: undefined,
      q: undefined,
      tab: "redirects",
    });
    nav.selectTab("insights");
    expect(patchSearch).toHaveBeenCalledWith({
      categoryId: undefined,
      deleted: undefined,
      status: undefined,
      q: undefined,
      tab: "insights",
    });
  });
});
