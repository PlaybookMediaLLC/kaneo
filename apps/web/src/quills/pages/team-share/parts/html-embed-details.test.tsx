import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { widgetSnippets } from "../share-links";
import { HtmlEmbedDetails } from "./html-embed-details";

describe("HtmlEmbedDetails", () => {
  it("renders script loader, init, identify, and proxy code blocks", () => {
    const code = widgetSnippets("https://kaneo.test/api", "acme");
    const view = renderComponent(<HtmlEmbedDetails code={code} />);
    expect(
      view.getByRole("figure", { name: "1. Load the widget" }),
    ).toHaveTextContent(
      "https://kaneo.test/api/quills-public/acme/widget/sdk.js",
    );
    expect(view.getByRole("figure", { name: "2. Start it" })).toHaveTextContent(
      'Quills("init"',
    );
    expect(
      view.getByRole("figure", { name: "Optional: identify your users" }),
    ).toHaveTextContent("ssoToken");
  });
});
