import { type ReactNode, useMemo } from "react";
import { compileJourney, isJourney, type Journey } from "../core";
import { JourneyContext } from "./useJourney";

export interface JourneyProviderProps {
  /** Raw content (validated and compiled) or an already compiled `Journey`. */
  content: unknown;
  children?: ReactNode;
}

/**
 * Compiles `content` once per distinct identity (`useMemo`). Consumers must pass a stable
 * `content` (a module constant or memoised value), otherwise it recompiles on every render.
 * Invalid content throws `JourneyContentError` during render.
 */
export function JourneyProvider({ content, children }: JourneyProviderProps) {
  const journey: Journey = useMemo(
    () => (isJourney(content) ? content : compileJourney(content)),
    [content],
  );
  return <JourneyContext.Provider value={journey}>{children}</JourneyContext.Provider>;
}
