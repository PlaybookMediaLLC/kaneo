import {
  AlbusSupportAgent,
  AlbusWidget,
  QuillsSupportAgent,
  QuillsWidget,
  type QuillsWidgetProps,
} from "./QuillsWidget.js";
import { useQuillsEvent } from "./use-event.js";
import { useQuillsInit, type UseQuillsInitOptions } from "./use-init.js";
import { useQuills } from "./use-quills.js";
import { useQuillsState } from "./use-state.js";
import { useQuillsSupport } from "./use-support.js";

export {
  AlbusWidget,
  AlbusSupportAgent,
  QuillsWidget,
  QuillsSupportAgent,
  useQuillsInit,
  useQuills,
  useQuillsEvent,
  useQuillsState,
  useQuillsSupport,
};
export type { UseQuillsInitOptions, QuillsWidgetProps };

// Albus-branded hook and type aliases.
export const useAlbusInit = useQuillsInit;
export const useAlbus = useQuills;
export const useAlbusEvent = useQuillsEvent;
export const useAlbusState = useQuillsState;
export const useAlbusSupport = useQuillsSupport;
export type UseAlbusInitOptions = UseQuillsInitOptions;
export type AlbusWidgetProps = QuillsWidgetProps;

// The names before the rename to Quills. They stay for existing imports.
/** @deprecated Use `useQuillsInit` or `useAlbusInit`. */
export const useQuackbackInit = useQuillsInit;
/** @deprecated Use `UseQuillsInitOptions` or `UseAlbusInitOptions`. */
export type UseQuackbackInitOptions = UseQuillsInitOptions;
/** @deprecated Use `useQuills` or `useAlbus`. */
export const useQuackback = useQuills;
/** @deprecated Use `useQuillsEvent` or `useAlbusEvent`. */
export const useQuackbackEvent = useQuillsEvent;

// Re-export the singleton + types so users can import everything from one subpath.
export { default as Quills, Albus, Quackback } from "../index.js";
export type {
  InitOptions,
  Identity,
  OpenOptions,
  DestroyOptions,
  WidgetUser,
  WidgetState,
  WidgetViewName,
  WidgetTabKey,
  WidgetMode,
  EventName,
  EventMap,
  EventHandler,
  Unsubscribe,
} from "../index.js";
