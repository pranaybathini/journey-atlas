import { useCallback, useEffect, useRef, useState } from "react";
import type { Pose } from "../../core";
import { modeOf } from "../modeDef";
import { useJourney } from "../useJourney";
import { Bubble } from "./Bubble";
import { type OpenPhoto, PhotoViewer } from "./PhotoViewer";
import { type NarratorAdapter, emojiNarrator } from "./adapter";
import { useTypewriter } from "./useTypewriter";

/** Character width for the current screen, matching the slot beside the speech bubble. */
function useCharacterWidth(): number {
  const [w, setW] = useState(104);
  useEffect(() => {
    const set = () => setW(window.innerWidth >= 1024 ? 210 : window.innerWidth >= 640 ? 170 : 104);
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);
  return w;
}

export type NarratorProps = {
  index: number;
  /** The map has loaded; the narrator starts talking. */
  ready: boolean;
  reduce: boolean;
  /** Draws the character. Default: an emoji. `null`: no character, only the story card. */
  narrator?: NarratorAdapter | null | undefined;
  onNext(): void;
  /** Jump straight to a chapter. */
  onJump(i: number): void;
  /** Called once the intro's lines have all been said. */
  onIntroDone(): void;
  /** Back to the start, to watch the journey again. */
  onReplay(): void;
};

/**
 * The narrator and its speech bubble, pinned to the bottom of the screen over the map. The bubble
 * types out the current chapter's lines one after another; the character's pose follows the line.
 */
export function Narrator({
  index,
  ready,
  reduce,
  narrator,
  onNext,
  onJump,
  onIntroDone,
  onReplay,
}: NarratorProps) {
  const journey = useJourney();
  const { content, chapters } = journey;
  const ch = chapters[index];
  const typing = useTypewriter(ch?.lines ?? [], { ready, reduce, resetKey: index });
  const [open, setOpen] = useState<OpenPhoto | null>(null);
  const width = useCharacterWidth();
  const introDone = useRef(onIntroDone);
  introDone.current = onIntroDone;
  const close = useCallback(() => setOpen(null), []);

  const { finished } = typing;
  useEffect(() => {
    if (finished && index === 0 && ready) introDone.current();
  }, [finished, index, ready]);

  if (!ch) return null;
  const stop =
    ch.stop !== undefined && Object.hasOwn(content.stops, ch.stop)
      ? content.stops[ch.stop]
      : undefined;
  const poses: readonly Pose[] = ch.poses ?? [];
  const pose: Pose = ready ? (poses[Math.min(typing.line, poses.length - 1)] ?? "idle") : "idle";
  const character = narrator === undefined ? emojiNarrator : narrator;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-start px-3 pb-3 sm:flex-row sm:items-end sm:px-6 sm:pb-6 lg:px-10">
      {character && (
        <div
          data-narrator-character
          className="relative -mb-1 ml-2 h-[104px] w-[104px] shrink-0 sm:-mr-5 sm:mb-0 sm:ml-0 sm:h-[230px] sm:w-[190px] lg:h-[270px] lg:w-[226px]"
          aria-hidden
        >
          <div className="absolute inset-x-0 bottom-0 flex justify-center">
            {character.render({ pose, width, still: reduce })}
          </div>
        </div>
      )}
      <Bubble
        index={index}
        count={journey.count}
        chapters={chapters}
        chapter={ch}
        mode={modeOf(content, ch.mode)}
        typing={typing}
        ready={ready}
        reduce={reduce}
        photos={stop?.photos ?? []}
        stopLabel={stop?.label ?? ch.where}
        profile={content.profile}
        onNext={onNext}
        onJump={onJump}
        onReplay={onReplay}
        onOpenPhoto={(photo) => setOpen({ photo, label: stop?.label ?? ch.where })}
      />
      <PhotoViewer open={open} reduce={reduce} onClose={close} />
    </div>
  );
}
