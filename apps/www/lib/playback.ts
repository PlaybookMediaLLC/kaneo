// When each line of a scripted conversation appears, in ms from the start. Every line after the
// first waits `gap`, and replies (not the customer's own lines) also show a typing indicator for
// `typing` first, so `typingFrom` marks when that indicator starts.
export function playbackTimeline(
  lines: { from: string }[],
  { gap = 1100, typing = 700 } = {},
) {
  let at = 0;
  return lines.map((line, index) => {
    if (index > 0) at += gap;
    const types = line.from === "team" || line.from === "assistant";
    const typingFrom = types ? at : null;
    if (types) at += typing;
    return { typingFrom, showAt: at };
  });
}
