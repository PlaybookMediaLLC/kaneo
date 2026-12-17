export const sections = {
  attention: "team.desk.attention",
  conversations: "team.desk.conversations",
  feedback: "team.desk.feedback",
  announce: "team.desk.announce",
  setup: "team.setup.title",
  trending: "team.desk.trending",
  activity: "team.desk.activity",
  health: "team.desk.health",
  boards: "team.home.boards",
} as const;
export type Section = keyof typeof sections;
export const focuses = {
  general: "team.desk.general",
  support: "team.desk.support",
  product: "team.desk.product",
  founder: "team.desk.founder",
  admin: "team.desk.admin",
  knowledge: "team.desk.knowledge",
};
export type Focus = keyof typeof focuses;
const priorities: Record<Focus, Section[]> = {
  general: ["attention", "boards", "activity", "trending"],
  support: ["conversations", "attention"],
  product: ["feedback", "trending", "attention"],
  founder: ["attention", "trending", "conversations"],
  admin: ["attention", "boards", "activity", "health", "setup"],
  knowledge: ["health", "activity", "setup"],
};
export type Layout = {
  focus: Focus;
  order: Section[];
  side: Section[];
  hidden: Section[];
};
const ids = Object.keys(sections) as Section[];
export function preset(focus: Focus): Layout {
  const priority = priorities[focus];
  return {
    focus,
    order: [...priority, ...ids.filter((id) => !priority.includes(id))],
    side: ids.filter(
      (id) =>
        ["setup", "trending", "activity", "health"].includes(id) &&
        (focus === "admin" || focus === "general" || !priority.includes(id)),
    ),
    hidden: [],
  };
}
export function readLayout(raw: string | null, fallback: Focus): Layout {
  if (!raw) return preset(fallback);
  try {
    const data = JSON.parse(raw);
    if (!Object.hasOwn(focuses, data.focus)) return preset(fallback);
    const clean = (list: unknown[]) => ids.filter((id) => list.includes(id));
    const order = Array.from(
      new Set<Section>([
        ...data.order.filter((id: Section) => ids.includes(id)),
        ...preset(data.focus).order,
      ]),
    );
    const hidden = clean(data.hidden);
    return {
      focus: data.focus,
      order,
      side: clean(data.side),
      hidden: hidden.length === ids.length ? [] : hidden,
    };
  } catch {
    return preset(fallback);
  }
}
export function move(layout: Layout, id: Section, direction: number) {
  const { order, side, hidden } = layout;
  const from = order.indexOf(id);
  if (from < 0 || hidden.includes(id) || Math.abs(direction) !== 1)
    return order;
  for (let i = from + direction; i >= 0 && i < order.length; i += direction) {
    const target = order[i]!;
    if (
      !hidden.includes(target) &&
      side.includes(target) === side.includes(id)
    ) {
      const next = [...order];
      next[from] = target;
      next[i] = id;
      return next;
    }
  }
  return order;
}
export function toggle(list: Section[], id: Section) {
  return list.includes(id) ? list.filter((key) => key !== id) : [...list, id];
}

export function defaultFocus(
  modules?: { feedback: boolean; supportInbox: boolean },
  role?: string | null,
): Focus {
  if (modules?.feedback === false) return "support";
  if (modules?.supportInbox === false) return "product";
  return role === "admin" ? "admin" : "general";
}
