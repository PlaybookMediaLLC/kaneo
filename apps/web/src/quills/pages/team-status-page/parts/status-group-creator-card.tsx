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
} from "../../../ui/upstream";

export interface StatusGroupCreatorCardProps {
  busy: boolean;
  onCreateGroup: (name: string) => Promise<void>;
}

export function StatusGroupCreatorCard({
  busy,
  onCreateGroup,
}: StatusGroupCreatorCardProps) {
  const { t } = useTranslation("quills");
  const [groupName, setGroupName] = useState("");
  const submitGroup = async () => {
    if (!groupName.trim()) return;
    await onCreateGroup(groupName.trim());
    setGroupName("");
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t("content-admin.status.components.addGroupTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-2">
        <Input
          aria-label={t("content-admin.status.components.groupNameLabel")}
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder={t(
            "content-admin.status.components.groupNamePlaceholder",
          )}
        />
        <Button
          type="button"
          size="sm"
          disabled={!groupName.trim() || busy}
          onClick={() => void submitGroup()}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          {t("content-admin.common.add")}
        </Button>
      </CardContent>
    </Card>
  );
}
