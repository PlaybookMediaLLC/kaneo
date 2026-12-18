import {
  HOUSE,
  HOUSE_FILL,
  CHAT_CIRCLE,
  CHAT_CIRCLE_FILL,
  BOOK_OPEN,
  BOOK_OPEN_FILL,
  LIGHTBULB,
  LIGHTBULB_FILL,
  MEGAPHONE,
  MEGAPHONE_FILL,
  X,
  CARET_RIGHT,
  ARROW_RIGHT,
  MAGNIFYING_GLASS,
  PLUS,
  PENCIL_SIMPLE,
  TRAY,
  TRAY_FILL,
  FOLDER_SIMPLE,
  ARROW_UP,
  SLIDERS_HORIZONTAL,
  LINK,
  LIFEBUOY,
  LIFEBUOY_FILL,
  CAMERA,
  IMAGE,
  PAPERCLIP,
  ARROW_UP_RIGHT,
  CARET_LEFT,
  CHECK,
  ARROW_COUNTER_CLOCKWISE,
  RECTANGLE,
  CARET_DOWN,
  BELL,
  BELL_FILL,
  FLAME,
  FILE_TEXT,
  GEAR,
  DATABASE,
  HEADSET,
  ROBOT,
  APP_WINDOW,
  DEVICE_MOBILE,
  GIFT,
  ROCKET_LAUNCH,
  CODE,
  SHIELD_CHECK,
  CREDIT_CARD,
} from "../icons/phosphor.js";

const paths = {
  home: HOUSE,
  messages: CHAT_CIRCLE,
  help: BOOK_OPEN,
  feedback: LIGHTBULB,
  updates: MEGAPHONE,
  close: X,
  back: CARET_LEFT,
  chevron: CARET_RIGHT,
  arrow: ARROW_RIGHT,
  search: MAGNIFYING_GLASS,
  plus: PLUS,
  pen: PENCIL_SIMPLE,
  inbox: TRAY,
  folder: FOLDER_SIMPLE,
  up: ARROW_UP,
  filter: SLIDERS_HORIZONTAL,
  link: LINK,
  support: LIFEBUOY,
  camera: CAMERA,
  image: IMAGE,
  attachment: PAPERCLIP,
  external: ARROW_UP_RIGHT,
  check: CHECK,
  undo: ARROW_COUNTER_CLOCKWISE,
  rectangle: RECTANGLE,
  down: CARET_DOWN,
  bell: BELL,
  flame: FLAME,
  "file-text": FILE_TEXT,
  gear: GEAR,
  database: DATABASE,
  headset: HEADSET,
  robot: ROBOT,
  "app-window": APP_WINDOW,
  mobile: DEVICE_MOBILE,
  gift: GIFT,
  rocket: ROCKET_LAUNCH,
  code: CODE,
  shield: SHIELD_CHECK,
  "credit-card": CREDIT_CARD,
};

export type IconName = keyof typeof paths;

const filledPaths: Partial<Record<IconName, string>> = {
  home: HOUSE_FILL,
  messages: CHAT_CIRCLE_FILL,
  help: BOOK_OPEN_FILL,
  feedback: LIGHTBULB_FILL,
  updates: MEGAPHONE_FILL,
  inbox: TRAY_FILL,
  support: LIFEBUOY_FILL,
  bell: BELL_FILL,
};

export function Icon({
  name,
  weight = "regular",
}: {
  name: IconName;
  weight?: "regular" | "fill";
}) {
  return (
    <svg
      aria-hidden="true"
      className={`qb-icon-${name}`}
      width="20"
      height="20"
      viewBox="0 0 256 256"
      fill="currentColor"
    >
      <path d={(weight === "fill" && filledPaths[name]) || paths[name]} />
    </svg>
  );
}
