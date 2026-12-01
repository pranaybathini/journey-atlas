import { BUILT_IN_MODES, type IconName, type JourneyContent } from "../core";

export type ResolvedMode = { label: string; emoji: string; icon?: IconName | undefined };

const BUILT_IN: Readonly<Record<string, ResolvedMode | undefined>> = BUILT_IN_MODES;

/** The mode a chapter or leg names: the document's own definition wins over the built-in one. */
export function modeOf(content: JourneyContent, id: string): ResolvedMode | undefined {
  const own = content.modes && Object.hasOwn(content.modes, id) ? content.modes[id] : undefined;
  if (own) return own;
  return Object.hasOwn(BUILT_IN, id) ? BUILT_IN[id] : undefined;
}
