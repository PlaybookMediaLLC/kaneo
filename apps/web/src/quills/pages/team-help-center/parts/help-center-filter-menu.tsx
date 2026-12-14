import { useTranslation } from "react-i18next";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
} from "../../../ui/upstream";

export interface HelpCenterFilterMenuProps {
  status: "all" | "draft" | "published";
  authorId: string;
  authors: readonly { id: string; name: string }[];
  onStatusChange: (status: "all" | "draft" | "published") => void;
  onAuthorChange: (authorId: string) => void;
}

const statusEntries: readonly ["all" | "draft" | "published", string][] = [
  ["all", "team-help-center.status.all"],
  ["draft", "team-help-center.status.draft"],
  ["published", "team-help-center.status.published"],
];

/** Filter menu items for ListHeader (F): status and author filters. */
export function HelpCenterFilterMenu({
  status,
  authorId,
  authors,
  onStatusChange,
  onAuthorChange,
}: HelpCenterFilterMenuProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <MenuGroup>
        <MenuGroupLabel>{t("team-help-center.filters.status")}</MenuGroupLabel>
        <MenuRadioGroup
          value={status}
          onValueChange={(value) =>
            onStatusChange(value as "all" | "draft" | "published")
          }
        >
          {statusEntries.map(([value, key]) => (
            <MenuRadioItem key={value} value={value}>
              {t(key)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuGroup>
      {authors.length > 0 ? (
        <>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>
              {t("team-help-center.filters.author")}
            </MenuGroupLabel>
            <MenuRadioGroup
              value={authorId}
              onValueChange={(value) => onAuthorChange(String(value))}
            >
              <MenuRadioItem value="">
                {t("team-help-center.filters.anyAuthor")}
              </MenuRadioItem>
              {authors.map((author) => (
                <MenuRadioItem key={author.id} value={author.id}>
                  {author.name}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuGroup>
        </>
      ) : null}
    </>
  );
}
