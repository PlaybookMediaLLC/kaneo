import { it, expect, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent } from "../test/render";
import { IntakeField } from "./intake-field";
it("sends boolean checkbox answers", () => {
  const change = vi.fn();
  const v = renderComponent(
    <IntakeField
      field={{
        key: "terms",
        label: "Terms",
        required: true,
        options: [],
        type: "checkbox",
      }}
      raw={false}
      change={change}
    />,
  );
  fireEvent.click(v.getByRole("checkbox", { name: "Terms (required)" }));
  expect(change).toHaveBeenCalledWith("terms", true);
});
