import { EMAIL_TEMPLATE_KEYS } from "../use-email-template-editor";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

interface EmailTemplateToolbarProps {
  brands: Array<{ id: string; name: string }>;
  selectedBrandId: string;
  setSelectedBrandId: (id: string) => void;
  templateKey: string;
  setTemplateKey: (key: string) => void;
  disabled?: boolean;
  busy: boolean;
  onLoad: () => void;
  onSave: () => void;
}

export function EmailTemplateToolbar({
  brands,
  selectedBrandId,
  setSelectedBrandId,
  templateKey,
  setTemplateKey,
  disabled,
  busy,
  onLoad,
  onSave,
}: EmailTemplateToolbarProps) {
  const locked = Boolean(disabled || busy);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {brands.length > 0 ? (
        <Select
          value={selectedBrandId}
          onValueChange={(v) => {
            if (v) setSelectedBrandId(v);
          }}
          disabled={locked}
        >
          <SelectTrigger className="w-44" aria-label="Email template brand">
            <SelectValue placeholder="Select brand" />
          </SelectTrigger>
          <SelectContent>
            {brands.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      <Select
        value={templateKey}
        onValueChange={(v) => {
          if (v) setTemplateKey(v);
        }}
        disabled={locked}
      >
        <SelectTrigger className="w-48" aria-label="Email template type">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {EMAIL_TEMPLATE_KEYS.map((item) => (
            <SelectItem key={item.key} value={item.key}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedBrandId ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={locked}
            onClick={onLoad}
          >
            Load saved
          </Button>
          <Button type="button" size="sm" disabled={locked} onClick={onSave}>
            Save template
          </Button>
        </>
      ) : null}
    </div>
  );
}
