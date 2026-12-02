// The autoplay rules behind hooks/use-autoplay.ts, kept pure so they can be tested.
// It plays only while the block is in view, the page is visible, nothing inside is hovered
// or focused, and reduced motion is off; a person choosing an item or pressing stop ends it.

export type AutoplayState = {
  index: number;
  inView: boolean;
  hovered: boolean;
  focused: boolean;
  hidden: boolean;
  reduced: boolean;
  stopped: boolean;
};

export type AutoplayEvent =
  | { type: "view" | "hover" | "focus" | "hidden" | "reduced"; value: boolean }
  | { type: "select"; index: number }
  | { type: "stop" }
  | { type: "tick"; count: number };

export const initialAutoplay: AutoplayState = {
  index: 0,
  inView: false,
  hovered: false,
  focused: false,
  hidden: false,
  reduced: false,
  stopped: false,
};

const flag = {
  view: "inView",
  hover: "hovered",
  focus: "focused",
  hidden: "hidden",
  reduced: "reduced",
} as const;

export function isPlaying(state: AutoplayState) {
  return (
    state.inView &&
    !state.hovered &&
    !state.focused &&
    !state.hidden &&
    !state.reduced &&
    !state.stopped
  );
}

export function autoplay(
  state: AutoplayState,
  event: AutoplayEvent,
): AutoplayState {
  switch (event.type) {
    case "select":
      return { ...state, index: event.index, stopped: true };
    case "stop":
      return { ...state, stopped: true };
    case "tick":
      // A timer that fires after a pause or stop must not move anything.
      return isPlaying(state)
        ? { ...state, index: (state.index + 1) % event.count }
        : state;
    default:
      return { ...state, [flag[event.type]]: event.value };
  }
}
