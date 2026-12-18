import { useTranslation } from "react-i18next";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useListBoards } from "../../../hooks/team/use-list-boards";
import { useListHelpCenterCategories } from "../../../hooks/team/use-list-help-center-categories";
import type { ListBoardsResponse } from "../../../api/team/list-boards";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { Button, Label } from "../../../ui/upstream";
import { SettingSelect } from "../../../ui/setting-select";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { useListTeams } from "../../../hooks/team/use-list-teams";
import { useListBrands } from "../../../hooks/team/use-list-brands";

type Selection = Record<
  "teamId" | "helpCategoryId" | "brandId" | "publicBoardId" | "memberBoardId",
  string
>;
type Product = ListSupportProductsResponse["products"][number];
export type ProductDestinationsProps = {
  workspaceId: string;
  current: Product | null;
  products: Product[];
  selected: Selection;
  setSelected: Dispatch<SetStateAction<Selection>>;
  adopt: boolean;
  setAdopt: (next: boolean) => void;
};

function useChoices<T>() {
  const { t } = useTranslation("quills");
  const [page, setPage] = useState<{ offset: number; previous: T[] }>({
    offset: 0,
    previous: [],
  });
  return {
    offset: String(page.offset),
    options: (items: T[] = []) => [...page.previous, ...items],
    more: (items?: T[], offset?: number | null) =>
      items && offset != null ? (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setPage({ offset, previous: [...page.previous, ...items] })
          }
        >
          {t("team-help-center.loadMore")}
        </Button>
      ) : null,
  };
}
function useSelect({ selected, setSelected }: ProductDestinationsProps) {
  const { t } = useTranslation("quills");
  const select = (
    key: keyof typeof selected,
    label: string,
    items: { id: string; name: string }[],
    board = false,
  ) => (
    <div className="grid gap-1 text-sm">
      <span>{label}</span>
      <SettingSelect
        label={label}
        value={selected[key] || "none"}
        options={[
          {
            value: "none",
            label: board
              ? t("settings-workspace.products.choose")
              : t("settings-workspace.products.none"),
          },
          ...items.map((x) => ({ value: x.id, label: x.name })),
        ]}
        onValueChange={async (next) =>
          setSelected((prev) => ({
            ...prev,
            [key]: next === "none" ? "" : next,
          }))
        }
      />
    </div>
  );
  return select;
}
export function ProductDestinations(props: ProductDestinationsProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const { workspaceId, current, products, adopt, setAdopt } = props;
  const param = { workspaceId };
  const select = useSelect(props);
  const brands = useListBrands({ param }, viewer);
  const teams = useListTeams({ param }, viewer);

  const collections =
    useChoices<ListHelpCenterCategoriesResponse["categories"][number]>();
  const destinations = useChoices<ListBoardsResponse["items"][number]>();
  const categories = useListHelpCenterCategories(
    {
      param,
      query: { deleted: "false", limit: "100", offset: collections.offset },
    },
    viewer,
  );
  const boards = useListBoards(
    {
      param: { workspaceId: adopt ? workspaceId : "" },
      query: { counts: "false", limit: "100", offset: destinations.offset },
    },
    viewer,
  );
  const used = new Set(
    products.flatMap((p) => [p.publicBoardId, p.memberBoardId]),
  );
  const available = destinations
    .options(boards.data?.items)
    .filter((b) => !used.has(b.id) && !b.visibleSegmentIds?.length);
  return (
    <TeamStateView
      loading={teams.isLoading || brands.isLoading || categories.isLoading}
      problem={teams.error ?? brands.error ?? categories.error}
    >
      {select(
        "teamId",
        t("settings-workspace.products.team"),
        teams.data?.teams ?? [],
      )}
      {select(
        "brandId",
        t("settings-workspace.products.brand"),
        brands.data?.brands ?? [],
      )}
      {select(
        "helpCategoryId",
        t("settings-workspace.products.collection"),
        collections
          .options(categories.data?.categories)
          .filter((c) => c.isPublic && !c.parentId && !c.segmentIds.length),
      )}
      {collections.more(
        categories.data?.categories,
        categories.data?.nextOffset,
      )}
      <p className="text-muted-foreground text-xs">
        {t("settings-workspace.products.help")}
      </p>
      {!current && (
        <>
          <Label>
            <input
              type="checkbox"
              checked={adopt}
              onChange={(e) => setAdopt(e.target.checked)}
            />
            {t("settings-workspace.products.adopt")}
          </Label>
          {adopt ? (
            <TeamStateView loading={boards.isLoading} problem={boards.error}>
              {select(
                "publicBoardId",
                t("settings-workspace.products.public"),
                available.filter((b) => b.access.view === "anonymous"),
                true,
              )}
              {select(
                "memberBoardId",
                t("settings-workspace.products.members"),
                available.filter((b) => b.access.view === "authenticated"),
                true,
              )}
              {destinations.more(boards.data?.items, boards.data?.nextOffset)}
            </TeamStateView>
          ) : (
            <p className="text-muted-foreground text-sm">
              {t("settings-workspace.products.automatic")}
            </p>
          )}
        </>
      )}
    </TeamStateView>
  );
}
