import { AsyncLocalStorage } from "node:async_hooks";
import type { SendingIdentity } from "@kaneo/email/quills";

export interface PortalMagicLinkBrand {
  workspaceName: string;
  logoUrl?: string;
  showPoweredBy: boolean;
  from?: SendingIdentity;
}

const storage = new AsyncLocalStorage<PortalMagicLinkBrand>();

export function withPortalMagicLinkBrand<T>(
  brand: PortalMagicLinkBrand,
  fn: () => Promise<T>,
): Promise<T> {
  return storage.run(brand, fn);
}

export function getPortalMagicLinkBrand(): PortalMagicLinkBrand | undefined {
  return storage.getStore();
}
