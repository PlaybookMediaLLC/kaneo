import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterSearchSynonymsResponse } from "../../../api/team/list-help-center-search-synonyms";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "../../../ui/upstream";

export interface HcSynonymsCardProps {
  items: ListHelpCenterSearchSynonymsResponse["items"];
  busy: boolean;
  onCreate: (term: string, synonyms: string[]) => Promise<void>;
  onDelete: (synonymId: string) => Promise<void>;
}

export function HcSynonymsCard({
  items,
  busy,
  onCreate,
  onDelete,
}: HcSynonymsCardProps) {
  const { t } = useTranslation("quills");
  const [term, setTerm] = useState("");
  const [synonymsText, setSynonymsText] = useState("");

  const handleAdd = async () => {
    const cleanedTerm = term.trim();
    const list = synonymsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!cleanedTerm || !list.length) return;
    await onCreate(cleanedTerm, list);
    setTerm("");
    setSynonymsText("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("content-admin.hc.insights.synonymsTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="hc-syn-term">
              {t("content-admin.hc.insights.termLabel")}
            </Label>
            <Input
              id="hc-syn-term"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={t("content-admin.hc.insights.termPlaceholder")}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="hc-syn-list">
              {t("content-admin.hc.insights.synonymsLabel")}
            </Label>
            <Input
              id="hc-syn-list"
              value={synonymsText}
              onChange={(e) => setSynonymsText(e.target.value)}
              placeholder={t("content-admin.hc.insights.synonymsPlaceholder")}
            />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!term.trim() || !synonymsText.trim() || busy}
            loading={busy}
            onClick={() => void handleAdd()}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("content-admin.common.add")}
          </Button>
        </div>

        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.length === 0 ? (
            <li className="p-3 text-xs text-muted-foreground">
              {t("content-admin.hc.insights.synonymsEmpty")}
            </li>
          ) : (
            items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-foreground">
                    {item.term}
                  </span>
                  {item.synonyms.map((word) => (
                    <Badge key={word} variant="secondary" size="sm">
                      {word}
                    </Badge>
                  ))}
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("content-admin.common.delete")}
                  onClick={() => void onDelete(item.id)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}
