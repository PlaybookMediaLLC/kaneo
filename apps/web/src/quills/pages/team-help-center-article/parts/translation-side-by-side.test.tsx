import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { TranslationSideBySide } from "./translation-side-by-side";

describe("TranslationSideBySide", () => {
  it("hides Translate with AI when aiConfigured is false and shows AI badge on AI drafts", () => {
    const source = getHelpCenterArticleFixture.ok({
      title: "Reset password",
      content: "Open sign in.",
    });
    const noAi = renderComponent(
      <TranslationSideBySide
        source={source}
        locale="fr"
        translation={undefined}
        aiConfigured={false}
        aiGenerated={false}
        aiPending={false}
        canUpdate
        canDelete
        busy={false}
        problem={null}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onSetStatus={vi.fn().mockResolvedValue(undefined)}
        onRequestAi={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(
      noAi.queryByRole("button", { name: /translate with ai/i }),
    ).not.toBeInTheDocument();

    const withAi = renderComponent(
      <TranslationSideBySide
        source={source}
        locale="fr"
        translation={{
          id: "tr_1",
          locale: "fr",
          title: "Réinitialiser",
          description: null,
          content: "Ouvrez connexion.",
          status: "draft",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
        }}
        aiConfigured
        aiGenerated
        aiPending={false}
        canUpdate
        canDelete
        busy={false}
        problem={null}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onSetStatus={vi.fn().mockResolvedValue(undefined)}
        onRequestAi={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(withAi.getByText(/ai-generated draft/i)).toBeInTheDocument();
    expect(
      withAi.getByRole("button", { name: /translate with ai/i }),
    ).toBeInTheDocument();
  });
});
