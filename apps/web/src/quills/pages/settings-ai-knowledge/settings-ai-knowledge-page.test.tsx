import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { describePageContract } from "../../test/contracts";
import { addWebSourceFixture } from "../../api/team/add-web-source.fixture";
import { getAssistantSettingsFixture } from "../../api/team/get-assistant-settings.fixture";
import { getQuinnPerformanceFixture } from "../../api/team/get-quinn-performance.fixture";
import { getCopilotUsageMetricsFixture } from "../../api/team/get-copilot-usage-metrics.fixture";
import { meta } from "./meta";
import { SettingsAiKnowledgePage } from "./settings-ai-knowledge-page";

const site = addWebSourceFixture.ok({
  enabled: true,
  title: "Refund policy",
  url: "https://example.org",
  status: "ready",
});
let api: ReturnType<typeof mockApi>;
function prepare(withSite = false) {
  api = mockApi();
  api.reply({ items: withSite ? [site] : [] });
  api.reply({ items: [] });
  api.reply({ items: [] });
  api.reply(getAssistantSettingsFixture.ok());
}
describe("AI knowledge", () => {
  describePageContract(meta, SettingsAiKnowledgePage, {
    loading: {
      prepare: () => {
        api = mockApi();
        for (let i = 0; i < 4; i++) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        api = mockApi();
        for (let i = 0; i < 4; i++) api.fail();
      },
    },
    empty: {
      prepare: () => prepare(),
      assert: async (view) => {
        expect(
          await view.findByText(/published help articles/),
        ).toBeInTheDocument();
      },
    },
    ready: {
      prepare: () => prepare(true),
      assert: async (view) => {
        expect(await view.findByText("Refund policy")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        prepare(true);
        api.reply({ id: site.id });
        api.reply({ items: [] });
      },
      act: async (view) => {
        fireEvent.click(await view.findByRole("button", { name: "Remove" }));
        fireEvent.click(
          within(await view.findByRole("alertdialog")).getByRole("button", {
            name: "Remove",
          }),
        );
      },
      assert: async (view) => {
        expect(
          await view.findByText(/published help articles/),
        ).toBeInTheDocument();
        expect(api.calls("deleteQuillsWebSource")).toHaveLength(1);
      },
    },
  });
  it("does not load knowledge with a non-manager role", async () => {
    api = mockApi();
    const view = renderPage(SettingsAiKnowledgePage, meta, {
      permissions: { manageSettings: false },
    });
    expect(await view.findByRole("alert")).toHaveTextContent(/permission/i);
    expect(api.calls()).toHaveLength(0);
  });
  it("validates a public web address and refetches the source", async () => {
    prepare();
    api.reply(site);
    api.reply({ items: [site] });
    const view = renderPage(SettingsAiKnowledgePage, meta);
    fireEvent.click(await view.findByRole("button", { name: "Add source" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Web page" }));
    const input = await view.findByLabelText("Public URL");
    fireEvent.change(input, {
      target: { value: "https://secret@example.org" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save source" }));
    expect(await view.findByRole("alert")).toHaveTextContent(/credentials/);
    expect(api.calls("addQuillsWebSource")).toHaveLength(0);
    fireEvent.change(input, { target: { value: site.url } });
    fireEvent.click(view.getByRole("button", { name: "Save source" }));
    expect(await view.findByText("Refund policy")).toBeInTheDocument();
    expect(await api.calls("addQuillsWebSource")[0]!.json()).toEqual({
      url: site.url,
    });
  });
  it("sends a bounded Markdown document as text", async () => {
    prepare();
    api.reply({ id: "doc" });
    api.reply({ items: [] });
    const view = renderPage(SettingsAiKnowledgePage, meta);
    fireEvent.click(await view.findByRole("button", { name: "Add source" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Document" }));
    fireEvent.change(await view.findByLabelText("Document title"), {
      target: { value: "Details" },
    });
    const file = new File(["hello"], "guide.md");
    Object.defineProperty(file, "text", { value: async () => "hello" });
    fireEvent.change(view.getByLabelText("Choose a document"), {
      target: { files: [file] },
    });
    fireEvent.submit(
      view.getByRole("button", { name: "Save source" }).closest("form")!,
    );
    await waitFor(() =>
      expect(api.calls("uploadQuillsAssistantDocument")).toHaveLength(1),
    );
    expect(await api.calls("uploadQuillsAssistantDocument")[0]!.json()).toEqual(
      {
        title: "Details",
        content: "hello",
        mimeType: "text/markdown",
        fileName: "guide.md",
      },
    );
  });
  it("renders seeded involvement, tool and copilot metrics", async () => {
    prepare();
    api.reply(
      getQuinnPerformanceFixture.ok({
        involvements: 20,
        resolutionRate: 0.65,
        confirmedResolutions: 8,
        assumedResolutions: 5,
      }),
    );
    api.reply({
      items: [
        {
          toolName: "pricing_lookup",
          total: 7,
          succeeded: 5,
          failed: 1,
          denied: 1,
          averageLatencyMs: 25,
        },
      ],
    });
    api.reply(
      getCopilotUsageMetricsFixture.ok({
        calls: [{ step: "copilot", calls: 14, failed: 2, totalTokens: 275 }],
      }),
    );
    const view = renderPage(SettingsAiKnowledgePage, meta);
    await view.findByText(/published help articles/);
    fireEvent.click(view.getByRole("tab", { name: "Performance" }));
    expect(await view.findByText("65%")).toBeInTheDocument();
    expect(view.getByText("pricing_lookup")).toBeInTheDocument();
    expect(view.getByText(/14 calls/)).toHaveTextContent("275 tokens");
  });
});

it("loads the shared rules and their statistics only on the guidance tab", async () => {
  prepare();
  api.reply({ items: [] });
  api.reply({ items: [] });
  const view = renderPage(SettingsAiKnowledgePage, meta);
  await view.findByText(/published help articles/);
  expect(api.calls("listQuillsGuidanceRules")).toHaveLength(0);
  fireEvent.click(view.getByRole("tab", { name: "Guidance" }));
  expect(await view.findByText("No guidance rules")).toBeVisible();
  expect(api.calls("getQuillsGuidanceRuleStats")).toHaveLength(1);
});
