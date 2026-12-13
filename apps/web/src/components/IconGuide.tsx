import type { NarratorAdapter } from "journey-atlas/react";
import { Compass, Hand, Navigation, Sparkles, ThumbsUp } from "lucide-react";

const ICONS = {
  idle: Compass,
  wave: Hand,
  point: Navigation,
  thumbsUp: ThumbsUp,
  yes: Compass,
  dance: Sparkles,
} as const;

/** A drawn guide badge. Each pose swaps the icon, so the guide still reacts to the story without an emoji. */
export const iconGuide: NarratorAdapter = {
  render({ pose, width }) {
    const Icon = ICONS[pose as keyof typeof ICONS] ?? Compass;
    const size = Math.round(width * 0.62);
    return (
      <span
        role="img"
        aria-label="Guide"
        style={{ width: size, height: size }}
        className="grid place-items-center rounded-full border border-white/30 bg-[#12202f] text-[#7be3c4] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] ring-4 ring-[#7be3c4]/15"
      >
        <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.6} aria-hidden />
      </span>
    );
  },
};
