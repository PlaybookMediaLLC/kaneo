// The launcher's own words in the host page. The SDK bundle carries only these few phrases;
// the panel's copy comes with the iframe page (src/ui/i18n).

type Copy = {
  open: string;
  close: string;
  dismiss: string;
  newUpdate: string;
  badge: string;
  title: string;
};

const COPY: Record<string, string> = {
  en: "Open feedback widget|Close feedback widget|Dismiss|New: ",
  fr: "Ouvrir le widget d’aide|Fermer le widget d’aide|Ignorer|Nouveau : |Aide",
  de: "Hilfe öffnen|Hilfe schließen|Schließen|Neu: |Hilfe",
  es: "Abrir ayuda|Cerrar ayuda|Descartar|Nuevo: |Ayuda",
  ar: "فتح مساعدة|إغلاق مساعدة|تجاهل|جديد: |مساعدة",
  ru: "Открыть помощь|Закрыть помощь|Скрыть|Новое: |Помощь",
  pt: "Abrir ajuda|Fechar ajuda|Dispensar|Novo: |Ajuda",
  zh: "打开帮助|关闭帮助|关闭|新：|帮助",
  "zh-tw": "開啟說明小工具|關閉說明小工具|關閉提示|新：|說明",
  nl: "Hulp openen|Hulp sluiten|Negeren|Nieuw: ",
  pl: "Otwórz pomoc|Zamknij pomoc|Odrzuć|Nowość: |Pomoc",
  th: "เปิดช่วยเหลือ|ปิดช่วยเหลือ|ปิด|ใหม่: ",
  uk: "Відкрити допомогу|Закрити допомогу|Сховати|Нове: |Допомога",
};

/** The launcher copy for a language tag; English when the language is not supported. */
export function launcherCopy(locale: string | undefined): Copy {
  const tag = (locale ?? "").toLowerCase();
  const key = /^zh-(tw|hk|mo|hant)/.test(tag) ? "zh-tw" : tag;
  const [open = "", close = "", dismiss = "", prefix = "", title = "Help"] = (
    COPY[key] ??
    COPY[tag.split("-")[0]!] ??
    COPY.en!
  ).split("|");
  return {
    open,
    close,
    dismiss,
    newUpdate: `${prefix}{title}`,
    badge: prefix.trim().slice(0, -1).trim(),
    title,
  };
}
