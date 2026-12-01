import { createContext, useContext } from "react";
import type { Journey } from "../core";

export const JourneyContext = createContext<Journey | null>(null);

/** The compiled journey of the enclosing `<Journey>` / `JourneyProvider`. */
export function useJourney(): Journey {
  const journey = useContext(JourneyContext);
  if (journey === null) throw new Error("useJourney must be used inside <Journey>");
  return journey;
}
