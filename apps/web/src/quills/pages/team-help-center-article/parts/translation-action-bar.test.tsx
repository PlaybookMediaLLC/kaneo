import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { TranslationActionBar } from "./translation-action-bar";

describe("TranslationActionBar", () => {
  it("renders save, publish, and delete actions when permitted", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <TranslationActionBar
        localeLabel="French"
        hasTranslation
        isPublished={false}
        canUpdate
        canDelete
        busy={false}
        onSave={onSave}
        onTogglePublish={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /save draft/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(view.getByRole("button", { name: /publish/i })).toBeInTheDocument();
  });

  it("renders nothing when viewer lacks update and delete permissions", () => {
    const view = renderComponent(
      <TranslationActionBar
        localeLabel="French"
        hasTranslation
        isPublished
        canUpdate={false}
        canDelete={false}
        busy={false}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onTogglePublish={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(view.queryByRole("button")).not.toBeInTheDocument();
  });
});
