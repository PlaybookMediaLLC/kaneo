import { fixture } from "../../../framework/contract";
import { helpSeed, type HelpIds } from "../seed.fixture";
export const getQuillsPublicHelpCenterScript = fixture({
  seed: helpSeed,
  valid: () => ({}),
  hidden: (ids: HelpIds) => ids.hidden,
  own: () => [],
});
