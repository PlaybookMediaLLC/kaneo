import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterCategoryTranslationsFixture } from "../../../api/team/list-help-center-category-translations.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { CategoryTranslations } from "./category-translations";

const runtimeValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

describe("CategoryTranslations", () => {
  it("shows empty guidance when no additional locales are enabled", () => {
    const api = mockApi();
    api.reply(listHelpCenterCategoryTranslationsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={runtimeValue}>
        <CategoryTranslations
          workspaceId="workspace_test_1"
          categoryId="cat_1"
          additionalLocales={[]}
          canManage
        />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText(/enable additional languages/i)).toBeInTheDocument();
  });

  it("renders locale tabs and stored translation values", async () => {
    const api = mockApi();
    api.reply(
      listHelpCenterCategoryTranslationsFixture.ok({
        translations: [
          {
            id: "tr_1",
            locale: "fr",
            name: "Facturation",
            description: "Factures",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-02T00:00:00.000Z",
          },
        ],
        statuses: [
          {
            locale: "fr",
            status: "translated",
            updatedAt: "2026-01-02T00:00:00.000Z",
          },
        ],
      }),
    );
    const view = renderComponent(
      <TeamRuntimeProvider value={runtimeValue}>
        <CategoryTranslations
          workspaceId="workspace_test_1"
          categoryId="cat_1"
          additionalLocales={["fr"]}
          canManage={false}
        />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText("Facturation")).toBeInTheDocument();
  });
});
