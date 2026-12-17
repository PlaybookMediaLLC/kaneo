import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { AssistantSources } from "./assistant-sources";

it("renders trusted web links and keeps other source titles as text", () => {
  const view = renderComponent(
    <AssistantSources
      sources={[
        { title: "Export", url: "https://help.example.org/export" },
        { title: "Untrusted", url: "javascript:alert(1)" },
        { title: "Snippet", url: "" },
      ]}
    />,
  );
  expect(view.getAllByRole("link")).toHaveLength(1);
  expect(view.getByRole("link", { name: "Export" })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  expect(view.getByText("Snippet")).toBeInTheDocument();
  expect(view.getByText("Untrusted")).toBeInTheDocument();
});
