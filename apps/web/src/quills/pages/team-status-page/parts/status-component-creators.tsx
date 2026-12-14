import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import { StatusGroupCreatorCard } from "./status-group-creator-card";

const UNGROUPED = "__ungrouped__";

export interface StatusComponentCreatorsProps {
  groups: Array<{ id: string; name: string }>;
  compBusy: boolean;
  groupBusy: boolean;
  onCreateComponent: (input: {
    name: string;
    description?: string;
    groupId: string | null;
  }) => Promise<void>;
  onCreateGroup: (name: string) => Promise<void>;
}

export function StatusComponentCreators({
  groups,
  compBusy,
  groupBusy,
  onCreateComponent,
  onCreateGroup,
}: StatusComponentCreatorsProps) {
  const { t } = useTranslation("quills");
  const [compName, setCompName] = useState("");
  const [compDesc, setCompDesc] = useState("");
  const [compGroup, setCompGroup] = useState(UNGROUPED);
  const groupItems = [
    { value: UNGROUPED, label: t("content-admin.status.components.ungrouped") },
    ...groups.map((g) => ({ value: g.id, label: g.name })),
  ];

  const submitComponent = async () => {
    if (!compName.trim()) return;
    await onCreateComponent({
      name: compName.trim(),
      description: compDesc.trim() || undefined,
      groupId: compGroup === UNGROUPED ? null : compGroup,
    });
    setCompName("");
    setCompDesc("");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>
            {t("content-admin.status.components.addComponentTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Input
            aria-label={t("content-admin.status.components.componentNameLabel")}
            value={compName}
            onChange={(e) => setCompName(e.target.value)}
            placeholder={t(
              "content-admin.status.components.componentNamePlaceholder",
            )}
          />
          <Input
            aria-label={t("content-admin.status.components.componentDescLabel")}
            value={compDesc}
            onChange={(e) => setCompDesc(e.target.value)}
            placeholder={t(
              "content-admin.status.components.componentDescPlaceholder",
            )}
          />
          <div className="flex items-center gap-2">
            <Select
              items={groupItems}
              value={compGroup}
              onValueChange={(v) => setCompGroup(v ?? UNGROUPED)}
            >
              <SelectTrigger
                className="flex-1"
                aria-label={t(
                  "content-admin.status.components.componentGroupLabel",
                )}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {groupItems.map((g) => (
                  <SelectItem key={g.value} value={g.value}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              disabled={!compName.trim() || compBusy}
              onClick={() => void submitComponent()}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t("content-admin.common.add")}
            </Button>
          </div>
        </CardContent>
      </Card>
      <StatusGroupCreatorCard busy={groupBusy} onCreateGroup={onCreateGroup} />
    </div>
  );
}
