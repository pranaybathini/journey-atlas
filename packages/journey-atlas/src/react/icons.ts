import {
  Bike,
  Briefcase,
  Building2,
  Bus,
  Camera,
  Footprints,
  GraduationCap,
  Heart,
  House,
  Laptop,
  type LucideIcon,
  Map as MapIcon,
  MapPin,
  Mountain,
  NotebookPen,
  Plane,
  School,
  Sparkles,
  TrainFront,
} from "lucide-react";
import type { IconName } from "../core";

const ICONS: Record<IconName, LucideIcon> = {
  house: House,
  school: School,
  "graduation-cap": GraduationCap,
  "building-2": Building2,
  "notebook-pen": NotebookPen,
  "map-pin": MapPin,
  plane: Plane,
  "train-front": TrainFront,
  bus: Bus,
  bike: Bike,
  footprints: Footprints,
  laptop: Laptop,
  sparkles: Sparkles,
  map: MapIcon,
  briefcase: Briefcase,
  mountain: Mountain,
  camera: Camera,
  heart: Heart,
};

/** Map a content icon name to its lucide component; `fallback` when no name is given. */
export function resolveIcon(name: IconName | undefined, fallback: LucideIcon): LucideIcon {
  return name === undefined ? fallback : ICONS[name];
}
