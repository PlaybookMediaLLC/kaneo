import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusIncidentTitleFields } from "./status-incident-title-fields";

describe("StatusIncidentTitleFields", () => {
  it("edits incident title and update message", () => {
    const onTitleChange = vi.fn();
    const onBodyChange = vi.fn();
    const view = renderComponent(
      <StatusIncidentTitleFields
        title="API latency"
        body="Investigating"
        notify
        onTitleChange={onTitleChange}
        onBodyChange={onBodyChange}
        onNotifyChange={vi.fn()}
      />,
    );
    fireEvent.change(view.getByLabelText(/Incident title/i), {
      target: { value: "Elevated errors" },
    });
    expect(onTitleChange).toHaveBeenCalledWith("Elevated errors");
    fireEvent.change(view.getByLabelText(/Update message/i), {
      target: { value: "Root cause identified" },
    });
    expect(onBodyChange).toHaveBeenCalledWith("Root cause identified");
  });
});
