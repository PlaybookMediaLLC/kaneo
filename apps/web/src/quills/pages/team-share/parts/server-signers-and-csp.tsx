import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  CspTarget,
  ServerSignerLanguage,
  SnippetOption,
} from "../share-links";
import { CodeBlock } from "./code-block";

function SnippetPicker<T extends string>({
  options,
  ariaLabel,
  codeLabel,
}: {
  options: readonly SnippetOption<T>[];
  ariaLabel: string;
  codeLabel: (option: SnippetOption<T>) => string;
}) {
  const [active, setActive] = useState<T>(options[0]!.id);
  const current = options.find((opt) => opt.id === active) ?? options[0]!;
  return (
    <div className="grid gap-2">
      <div
        role="group"
        aria-label={ariaLabel}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((opt) => {
          const isSelected = opt.id === current.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setActive(opt.id)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                isSelected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <CodeBlock label={codeLabel(current)} code={current.code} />
    </div>
  );
}

export function ServerSignerPicker({
  signers,
}: {
  signers: readonly SnippetOption<ServerSignerLanguage>[];
}) {
  const { t } = useTranslation("quills");
  return (
    <SnippetPicker
      options={signers}
      ariaLabel={t("team-share.widget.serverSignersLabel")}
      codeLabel={(opt) =>
        t("team-share.widget.serverSignLang", { lang: opt.label })
      }
    />
  );
}

export function CspSnippetPicker({
  snippets,
}: {
  snippets: readonly SnippetOption<CspTarget>[];
}) {
  const { t } = useTranslation("quills");
  return (
    <SnippetPicker
      options={snippets}
      ariaLabel={t("team-share.widget.cspLabel")}
      codeLabel={(opt) =>
        t("team-share.widget.cspTarget", { target: opt.label })
      }
    />
  );
}
