import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlesResponse } from "../../../api/team/list-help-center-articles";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { ListHelpCenterRedirectRulesResponse } from "../../../api/team/list-help-center-redirect-rules";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface HcRedirectsCardProps {
  rules: ListHelpCenterRedirectRulesResponse["rules"];
  articles: ListHelpCenterArticlesResponse["articles"];
  categories: ListHelpCenterCategoriesResponse["categories"];
  busy: boolean;
  onCreate: (input: {
    path: string;
    targetType: "article" | "category";
    targetId: string;
  }) => Promise<void>;
  onDelete: (ruleId: string) => Promise<void>;
}

function targetOptions(
  targetType: "article" | "category",
  articles: HcRedirectsCardProps["articles"],
  categories: HcRedirectsCardProps["categories"],
) {
  if (targetType === "article") {
    return articles
      .filter((a) => a.status === "published")
      .map((a) => ({ id: a.id, label: a.title }));
  }
  return categories
    .filter((c) => c.isPublic)
    .map((c) => ({ id: c.id, label: c.name }));
}

function RedirectRulesList({
  rules,
  onDelete,
}: {
  rules: HcRedirectsCardProps["rules"];
  onDelete: (ruleId: string) => Promise<void>;
}) {
  const { t } = useTranslation("quills");
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {rules.length === 0 ? (
        <li className="p-3 text-xs text-muted-foreground">
          {t("content-admin.hc.redirects.empty")}
        </li>
      ) : (
        rules.map((rule) => (
          <li
            key={rule.id}
            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <code className="truncate text-xs text-foreground">
                {rule.path}
              </code>
              <Badge variant="secondary" size="sm">
                {rule.targetType}
              </Badge>
              <span className="truncate text-xs text-muted-foreground">
                {rule.targetLabel ?? rule.targetId}
              </span>
            </div>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={() => void onDelete(rule.id)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        ))
      )}
    </ul>
  );
}

export function HcRedirectsCard({
  rules,
  articles,
  categories,
  busy,
  onCreate,
  onDelete,
}: HcRedirectsCardProps) {
  const { t } = useTranslation("quills");
  const [path, setPath] = useState("");
  const [targetType, setTargetType] = useState<"article" | "category">(
    "article",
  );
  const [targetId, setTargetId] = useState("");
  const targets = targetOptions(targetType, articles, categories);
  const activeTargetId = targetId || targets[0]?.id || "";
  const typeItems = [
    { value: "article", label: t("content-admin.hc.redirects.article") },
    { value: "category", label: t("content-admin.hc.redirects.category") },
  ];
  const targetItems = targets.map((target) => ({
    value: target.id,
    label: target.label,
  }));

  const handleAdd = async () => {
    const cleanPath = path.trim();
    if (!cleanPath || !activeTargetId) return;
    await onCreate({ path: cleanPath, targetType, targetId: activeTargetId });
    setPath("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("content-admin.hc.redirects.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="hc-red-path">
              {t("content-admin.hc.redirects.pathLabel")}
            </Label>
            <Input
              id="hc-red-path"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder={t("content-admin.hc.redirects.pathPlaceholder")}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="hc-red-type">
              {t("content-admin.hc.redirects.typeLabel")}
            </Label>
            <Select
              items={typeItems}
              value={targetType}
              onValueChange={(v) => {
                setTargetType(v === "category" ? "category" : "article");
                setTargetId("");
              }}
            >
              <SelectTrigger id="hc-red-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {typeItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="hc-red-target">
              {t("content-admin.hc.redirects.targetLabel")}
            </Label>
            <Select
              items={targetItems}
              value={activeTargetId}
              onValueChange={(v) => setTargetId(v ?? "")}
            >
              <SelectTrigger id="hc-red-target">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {targetItems.map((target) => (
                  <SelectItem key={target.value} value={target.value}>
                    {target.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!path.trim() || !activeTargetId || busy}
            loading={busy}
            onClick={() => void handleAdd()}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("content-admin.common.add")}
          </Button>
        </div>
        <RedirectRulesList rules={rules} onDelete={onDelete} />
      </CardContent>
    </Card>
  );
}
