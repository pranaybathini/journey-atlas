import { type ReactNode, createElement } from "react";
import type { Pose } from "../../core";

/** Draws the narrator. `still` asks for no animation (reduced motion). */
export type NarratorAdapter = {
  render(p: { pose: Pose; width: number; still: boolean }): ReactNode;
};

const EMOJI: Record<Pose, string> = {
  wave: "👋",
  point: "👉",
  thumbsUp: "👍",
  yes: "🙌",
  idle: "🙂",
  dance: "🕺",
};

/** The default narrator: one emoji per pose, with no assets to load. */
export const emojiNarrator: NarratorAdapter = {
  render: ({ pose, width }) =>
    createElement(
      "span",
      {
        "aria-hidden": true,
        style: { display: "block", fontSize: `${Math.round(width * 0.6)}px`, lineHeight: 1 },
      },
      EMOJI[pose],
    ),
};
