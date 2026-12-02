// The launcher's own words in the host page. The SDK bundle carries only these few phrases;
// the panel's copy comes with the iframe page (src/ui/i18n).

type Copy = { open: string; close: string; dismiss: string; newUpdate: string };
type Row = readonly [string, string, string, string];

const COPY: Record<string, Row> = {
  en: [
    "Open feedback widget",
    "Close feedback widget",
    "Dismiss",
    "New: {title}",
  ],
  fr: [
    "Ouvrir le widget d’aide",
    "Fermer le widget d’aide",
    "Ignorer",
    "Nouveau : {title}",
  ],
  de: [
    "Feedback-Widget öffnen",
    "Feedback-Widget schließen",
    "Schließen",
    "Neu: {title}",
  ],
  es: [
    "Abrir el widget de ayuda",
    "Cerrar el widget de ayuda",
    "Descartar",
    "Nuevo: {title}",
  ],
  ar: ["فتح أداة المساعدة", "إغلاق أداة المساعدة", "تجاهل", "جديد: {title}"],
  ru: [
    "Открыть виджет поддержки",
    "Закрыть виджет поддержки",
    "Скрыть",
    "Новое: {title}",
  ],
  pt: [
    "Abrir widget de ajuda",
    "Fechar widget de ajuda",
    "Dispensar",
    "Novo: {title}",
  ],
  zh: ["打开帮助小组件", "关闭帮助小组件", "关闭提示", "新：{title}"],
  "zh-tw": ["開啟說明小工具", "關閉說明小工具", "關閉提示", "新：{title}"],
  nl: ["Hulpwidget openen", "Hulpwidget sluiten", "Negeren", "Nieuw: {title}"],
  pl: [
    "Otwórz widżet pomocy",
    "Zamknij widżet pomocy",
    "Odrzuć",
    "Nowość: {title}",
  ],
  th: ["เปิดวิดเจ็ตช่วยเหลือ", "ปิดวิดเจ็ตช่วยเหลือ", "ปิด", "ใหม่: {title}"],
  uk: [
    "Відкрити віджет підтримки",
    "Закрити віджет підтримки",
    "Сховати",
    "Нове: {title}",
  ],
};

/** The launcher copy for a language tag; English when the language is not supported. */
export function launcherCopy(locale: string | undefined): Copy {
  const tag = (locale ?? "").toLowerCase();
  const traditional = /^zh-(tw|hk|mo|hant)/.test(tag);
  const [open, close, dismiss, newUpdate] =
    COPY[traditional ? "zh-tw" : tag] ?? COPY[tag.split("-")[0]!] ?? COPY.en!;
  return { open, close, dismiss, newUpdate };
}
