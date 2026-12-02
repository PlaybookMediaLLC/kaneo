import { digest } from "./assets.mjs";

const approved =
  "ee7d7754175c08bcd710cae0329509e0035b2bc470ecce3e2fefdb007621ddef";

export function assertApprovedMaster(bytes) {
  if (digest(bytes) !== approved)
    throw new Error(
      "Logo master differs from the user-approved artwork; review the new master before changing its approval pin",
    );
}
