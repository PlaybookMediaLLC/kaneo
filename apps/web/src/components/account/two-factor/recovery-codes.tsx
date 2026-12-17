import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

export function RecoveryCodes({
  codes,
  done,
}: {
  codes: readonly string[];
  done: () => void;
}) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  const text = codes.join("\n");
  return (
    <div className="grid gap-4">
      <p>{t("auth:factor.saveHint")}</p>
      <ul className="grid grid-cols-2 gap-1 rounded-md border p-3 font-mono">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast.success(t("auth:factor.copied"));
            } catch {
              toast.error(t("auth:factor.copyFailed"));
            }
          }}
        >
          {t("auth:factor.copy")}
        </Button>
        <a
          className="text-sm underline"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
          download="recovery-codes.txt"
        >
          {t("auth:factor.download")}
        </a>
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
        />
        {t("auth:factor.saved")}
      </label>
      <Button disabled={!saved} onClick={done}>
        {t("auth:factor.done")}
      </Button>
    </div>
  );
}
