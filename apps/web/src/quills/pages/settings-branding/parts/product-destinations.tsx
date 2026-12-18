import { useTranslation } from "react-i18next";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";
import { Button, Label } from "../../../ui/upstream";
import { SettingSelect } from "../../../ui/setting-select";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { listBoards } from "../../../api/team/list-boards";
import { listHelpCenterCategories } from "../../../api/team/list-help-center-categories";
import { quillsKey } from "../../../api/keys";
import type { PortalProblem } from "../../../core/types";
import { useListTeams } from "../../../hooks/team/use-list-teams";
import { useListBrands } from "../../../hooks/team/use-list-brands";

type Selection = Record<
  "teamId" | "helpCategoryId" | "brandId" | "publicBoardId" | "memberBoardId",
  string
>;
type Product = ListSupportProductsResponse["products"][number];
type Props = {
  workspaceId: string;
  current: Product | null;
  products: Product[];
  selected: Selection;
  setSelected: Dispatch<SetStateAction<Selection>>;
  adopt: boolean;
  setAdopt: (next: boolean) => void;
};
function More({
  query,
}: {
  query: {
    hasNextPage: boolean;
    isFetching: boolean;
    fetchNextPage: () => Promise<unknown>;
  };
}) {
  const { t } = useTranslation("quills");
  return query.hasNextPage ? (
    <Button
      type="button"
      variant="outline"
      disabled={query.isFetching}
      onClick={() => void query.fetchNextPage()}
    >
      {t("support.loadMore")}
    </Button>
  ) : null;
}
function useSelect({ selected, setSelected }: Props) {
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
export function ProductDestinations(props: Props) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const { workspaceId } = props;
  const param = { workspaceId };
  const select = useSelect(props);
  const brands = useListBrands({ param }, viewer);
  const teams = useListTeams({ param }, viewer);
  const categories = useInfiniteQuery({
    queryKey: quillsKey(workspaceId, viewer, "team", "productCollections"),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listHelpCenterCategories({
        param,
        query: { deleted: "false", limit: "100", offset: String(pageParam) },
      }),
    getNextPageParam: (page) => page.nextOffset ?? undefined,
  });
  return (
    <TeamStateView
      loading={teams.isLoading || brands.isLoading || categories.isLoading}
      problem={
        teams.error ??
        brands.error ??
        (categories.error as PortalProblem | null)
      }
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
        categories.data?.pages
          .flatMap((page) => page.categories)
          .filter((c) => c.isPublic && !c.parentId && !c.segmentIds.length) ??
          [],
      )}
      <More query={categories} />
      <p className="text-muted-foreground text-xs">
        {t("settings-workspace.products.help")}
      </p>
      <ProductBoards {...props} />
    </TeamStateView>
  );
}
function ProductBoards(props: Props) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const { workspaceId, current, products, adopt, setAdopt } = props;
  const select = useSelect(props);
  const boards = useInfiniteQuery({
    queryKey: quillsKey(workspaceId, viewer, "team", "productBoards"),
    initialPageParam: 0,
    enabled: adopt,
    queryFn: ({ pageParam }) =>
      listBoards({
        param: { workspaceId },
        query: { counts: "false", limit: "100", offset: String(pageParam) },
      }),
    getNextPageParam: (page) => page.nextOffset ?? undefined,
  });
  const used = new Set(
    products.flatMap((p) => [p.publicBoardId, p.memberBoardId]),
  );
  const available = (
    boards.data?.pages.flatMap((page) => page.items) ?? []
  ).filter((b) => !used.has(b.id) && !b.visibleSegmentIds?.length);
  return (
    <>
      {" "}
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
            <TeamStateView
              loading={boards.isLoading}
              problem={boards.error as PortalProblem | null}
            >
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
              <More query={boards} />
            </TeamStateView>
          ) : (
            <p className="text-muted-foreground text-sm">
              {t("settings-workspace.products.automatic")}
            </p>
          )}
        </>
      )}
    </>
  );
}
