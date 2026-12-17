import { createContext } from "react";
import type { Selection } from "./bulk-types";
export const SelectionContext = createContext<Selection | null>(null);
