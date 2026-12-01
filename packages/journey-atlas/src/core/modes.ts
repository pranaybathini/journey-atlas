export const ICON_NAMES = [
  "house",
  "school",
  "graduation-cap",
  "building-2",
  "notebook-pen",
  "map-pin",
  "plane",
  "train-front",
  "bus",
  "bike",
  "footprints",
  "laptop",
  "sparkles",
  "map",
  "briefcase",
  "mountain",
  "camera",
  "heart",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export interface ModeDef {
  label: string;
  emoji: string;
  icon: IconName;
}

export const BUILT_IN_MODES = {
  intro: { label: "Hello", emoji: "👋", icon: "sparkles" },
  home: { label: "Home", emoji: "🏡", icon: "house" },
  walk: { label: "Walk", emoji: "🚶", icon: "footprints" },
  bicycle: { label: "Bicycle", emoji: "🚲", icon: "bike" },
  bus: { label: "Bus", emoji: "🚌", icon: "bus" },
  train: { label: "Train", emoji: "🚆", icon: "train-front" },
  flight: { label: "Flight", emoji: "✈️", icon: "plane" },
  remote: { label: "Remote", emoji: "💻", icon: "laptop" },
  overview: { label: "Overview", emoji: "🗺️", icon: "map" },
} as const satisfies Record<string, ModeDef>;

export type BuiltInModeId = keyof typeof BUILT_IN_MODES;
