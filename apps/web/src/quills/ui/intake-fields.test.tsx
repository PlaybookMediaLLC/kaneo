import { it, expect } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { IntakeFields } from "./intake-fields";
it("renders a read-only preview when no change callback is supplied", () => {
  const v = renderComponent(
    <IntakeFields
      fields={[
        {
          key: "memo",
          label: "Message",
          required: false,
          options: [],
          type: "long_text",
        },
      ]}
      values={new Map([["memo", "Hello"]])}
    />,
  );
  expect(v.getByDisplayValue("Hello")).toBeDisabled();
});
