import { Ban, CircleSlash } from "lucide-react";
import { MenuItem, MenuSeparator } from "../../../ui/upstream";
export type BlockMenuItemProps = {
  blocked: boolean | null | undefined;
  label: string;
  block?: () => void;
  unblock?: () => void;
};
export function BlockMenuItem({
  blocked,
  label,
  block,
  unblock,
}: BlockMenuItemProps) {
  if (blocked == null) return null;
  const Icon = blocked ? CircleSlash : Ban;
  return (
    <>
      <MenuSeparator />
      <MenuItem
        variant={blocked ? undefined : "destructive"}
        onClick={blocked ? unblock : block}
      >
        <Icon aria-hidden />
        {label}
      </MenuItem>
    </>
  );
}
