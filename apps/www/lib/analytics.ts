// Self-hosted Plausible (REDESIGN_PLAN.md §3.2 A5), e.g.
// https://<plausible-host>/js/script.tagged-events.js. Unset: no analytics script, and the
// privacy policy says the site runs none.
export const plausibleScriptUrl = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC;

type CtaEvent = "Start free" | "Talk to us" | "Start trial";

// Plausible's tagged-events script turns these link classes into one event per click, with
// the spot on the page as a property, so every CTA placement can be compared.
export function track(event: CtaEvent, placement: string) {
  return `plausible-event-name=${event.replaceAll(" ", "+")} plausible-event-placement=${placement}`;
}
