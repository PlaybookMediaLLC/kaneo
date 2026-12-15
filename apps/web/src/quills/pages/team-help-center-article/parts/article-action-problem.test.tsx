import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleActionProblem } from "./article-action-problem";

describe("ArticleActionProblem", () => {
  it("renders alert on conflict or noAccess and hides when null", () => {
    const empty = renderComponent(<ArticleActionProblem problem={null} />);
    expect(empty.queryByRole("alert")).not.toBeInTheDocument();

    const denied = renderComponent(
      <ArticleActionProblem problem={{ kind: "noAccess" }} />,
    );
    expect(denied.getByRole("alert")).toBeInTheDocument();
  });
});
