import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ReleaseList } from "./release-list";
import type { AssistantReleaseSummary } from "./release-types";

const release: AssistantReleaseSummary = {
  id: "rel_1",
  version: 2,
  name: "Refund update",
  notes: null,
  status: "canary",
  rolloutPercent: 50,
  snapshotDigest: "abcdef1234567890",
  evalRunId: "eval_1",
  parentReleaseId: null,
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: null,
  rolledBackAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("ReleaseList", () => {
  it("renders empty status when there are no releases", () => {
    const view = renderComponent(
      <ReleaseList
        releases={[]}
        selectedId={null}
        evalRunsById={new Map()}
        onSelect={vi.fn()}
      />,
    );

    expect(view.getByRole("status")).toHaveTextContent(
      "No release bundles yet",
    );
  });

  it("selects a release bundle when clicked", () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <ReleaseList
        releases={[release]}
        selectedId="rel_1"
        evalRunsById={
          new Map([
            [
              "eval_1",
              { id: "eval_1", passed: true, promptDigest: "abcdef1234567890" },
            ],
          ])
        }
        onSelect={onSelect}
      />,
    );

    const button = view.getByRole("button", { name: /v2 — Refund update/i });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(view.getByText("50% traffic")).toBeInTheDocument();
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith("rel_1");
  });
});
