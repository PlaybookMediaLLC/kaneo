import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import {
  LinkTaskSearchResults,
  LinkWorkItemOptionGrid,
} from "./link-work-item-parts";

it("renders task search results and picks a task on click", () => {
  const onPick = vi.fn();
  const view = renderComponent(
    <LinkTaskSearchResults
      loading={false}
      hasError={false}
      pending={false}
      tasks={[
        { id: "t1", title: "Fix login", projectSlug: "APP", taskNumber: 7 },
      ]}
      onPick={onPick}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: /Fix login/i }));
  expect(onPick).toHaveBeenCalledWith("t1");
});

it("renders target type, relation, and sync mode selectors", () => {
  const view = renderComponent(
    <LinkWorkItemOptionGrid
      targetType="task"
      relation="implements"
      syncMode="both"
      onTargetTypeChange={vi.fn()}
      onRelationChange={vi.fn()}
      onSyncModeChange={vi.fn()}
    />,
  );
  expect(view.getAllByRole("combobox")).toHaveLength(3);
});
