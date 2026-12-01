import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ExternalLink, MapPin, RotateCcw } from "lucide-react";
import type { CompiledChapter, Photo, Profile } from "../../core";
import { cn } from "../cn";
import { resolveIcon } from "../icons";
import type { ResolvedMode } from "../modeDef";
import type { Typewriter } from "./useTypewriter";

const BUTTON =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold outline-none transition-[transform,background-color] focus-visible:ring-2 focus-visible:ring-[#5ef2d6] active:scale-[0.98]";
const SOLID = `${BUTTON} bg-white text-[#0b1218] hover:bg-white/85`;
const OUTLINE = `${BUTTON} px-2.5 text-white ring-1 ring-white/25 hover:bg-white/10 sm:px-3.5`;

/** Up to this many chapters get a dot each; a longer journey shows only the "n / N" counter. */
export const MAX_DOTS = 8;

export type BubbleProps = {
  index: number;
  count: number;
  chapters: readonly Pick<CompiledChapter, "title" | "mode">[];
  chapter: CompiledChapter;
  mode: ResolvedMode | undefined;
  typing: Typewriter;
  ready: boolean;
  reduce: boolean;
  photos: readonly Photo[];
  stopLabel: string;
  profile: Profile;
  onNext(): void;
  onPrev(): void;
  onJump(i: number): void;
  onReplay(): void;
  onOpenPhoto(photo: Photo): void;
};

/** The story card: the chapter's heading, its typed lines, photos and tools, and the way on. */
export function Bubble(p: BubbleProps) {
  const { index, chapter: ch, typing, reduce, ready } = p;
  const { line, chars, finished, skip } = typing;
  const ModeIcon = resolveIcon(p.mode?.icon, MapPin);
  const last = index === p.count - 1;
  const links = p.profile.links ?? [];
  const showDots = p.count > 1 && p.count <= MAX_DOTS;
  const nextLabel =
    index === 0 ? "Show me" : p.chapters[index + 1]?.mode === "overview" ? "Overview" : "Next";

  return (
    <div
      data-narrator-card
      className="pointer-events-auto relative w-full min-w-0 sm:mb-12 sm:w-auto sm:max-w-[30rem] sm:flex-1"
    >
      <span
        aria-hidden
        className="absolute -top-[7px] left-12 h-4 w-4 rotate-45 rounded-[3px] bg-[#0b1218]/90 ring-1 ring-white/15 [clip-path:polygon(0_0,100%_0,0_100%)] sm:-left-[7px] sm:bottom-7 sm:top-auto sm:[clip-path:polygon(0_0,0_100%,100%_100%)]"
      />
      <div className="rounded-2xl bg-[#0b1218]/90 p-4 text-white shadow-[0_24px_60px_-24px_rgb(0_0_0/0.65)] ring-1 ring-white/15 backdrop-blur-xl sm:p-6">
        {/* No exit animation on purpose: waiting for one before showing the next chapter left a stale
            card on screen when chapters changed quickly while frames were slow. */}
        <motion.div
          key={index}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0.12 : 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* the typed text is decorative: the same story is in the page as plain text */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: skipping the typing is a convenience; the text is also in the page */}
          <div
            aria-hidden
            onClick={finished ? undefined : skip}
            className={cn(!finished && "cursor-pointer")}
          >
            <p
              className={cn(
                "text-balance font-bold leading-[1.05] tracking-[-0.02em]",
                index === 0 ? "text-[1.9rem] sm:text-[2.6rem]" : "text-xl sm:text-2xl",
              )}
            >
              {ch.title}
            </p>
            <p
              className={cn(
                "font-medium text-white/70",
                index === 0 ? "mt-1.5 text-sm sm:text-base" : "mt-1 text-[13px] sm:text-sm",
              )}
            >
              {ch.where}
            </p>
            {index > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium tabular-nums text-[#5ef2d6]">
                <ModeIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
                <span>{p.mode?.label ?? ch.mode}</span>
                {ch.distance && (
                  <>
                    <span className="text-white/40">·</span>
                    <span>{ch.distance}</span>
                  </>
                )}
                <span className="text-white/40">·</span>
                <span className="text-white/55">{ch.when}</span>
              </p>
            )}
            <div
              className={cn(
                "space-y-2 text-[14px] leading-relaxed text-white/85 sm:text-[15px]",
                index === 0 ? "mt-4" : "mt-3",
              )}
            >
              {ch.lines.map((text, i) =>
                i > line ? null : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: lines are a fixed ordered list and may repeat
                  <p key={i}>
                    {i < line ? text : text.slice(0, chars)}
                    {i === line && !finished && ready && !reduce && (
                      <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-[#5ef2d6]" />
                    )}
                  </p>
                ),
              )}
            </div>
          </div>

          {p.photos.length > 0 && (
            <div className="mt-3">
              <ul className="flex gap-1.5">
                {p.photos.slice(0, 3).map((photo) => (
                  <li key={photo.url} className="w-[calc((100%-0.75rem)/3)]">
                    <button
                      type="button"
                      onClick={() => p.onOpenPhoto(photo)}
                      aria-label={`${photo.pano ? "360° view of" : "Photo of"} ${p.stopLabel}`}
                      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/15 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-[#5ef2d6] active:scale-[0.98]"
                    >
                      <img
                        src={photo.url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                      />
                      {photo.pano && (
                        <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          360°
                        </span>
                      )}
                    </button>
                    {photo.credit && (
                      <span className="mt-0.5 block truncate text-[10px] text-white/55">
                        {photo.credit}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[11px] text-white/55">
                Tap a photo to see it larger, with credits.
              </p>
            </div>
          )}

          {ch.tools && (
            <ul
              aria-hidden
              className={cn(
                "mt-3 flex flex-wrap gap-1.5 transition-opacity duration-500",
                finished ? "opacity-100" : "opacity-0",
              )}
            >
              {ch.tools.map((t) => (
                <li
                  key={t}
                  className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[12px] font-medium text-white/75"
                >
                  {t}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
            <nav aria-label="Chapters" className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={p.onPrev}
                disabled={index === 0}
                aria-label={
                  index === 0
                    ? "Previous chapter"
                    : `Previous chapter: ${p.chapters[index - 1]?.title ?? ""}`
                }
                className={cn(
                  BUTTON,
                  "w-9 justify-center bg-white/10 px-0 text-white ring-1 ring-white/45 hover:bg-white/20 disabled:pointer-events-none disabled:opacity-30",
                )}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              {showDots && (
                <div className="flex">
                  {p.chapters.map((c, i) => (
                    <button
                      // biome-ignore lint/suspicious/noArrayIndexKey: chapters are a fixed ordered list and may share titles
                      key={i}
                      type="button"
                      onClick={() => p.onJump(i)}
                      aria-label={`Chapter ${i + 1}: ${c.title}`}
                      aria-current={i === index ? "step" : undefined}
                      className="group flex h-7 min-w-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#5ef2d6]"
                    >
                      <span
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-300",
                          i === index
                            ? "w-5 bg-[#5ef2d6]"
                            : "w-1.5 bg-white/25 group-hover:bg-white/50",
                        )}
                      />
                    </button>
                  ))}
                </div>
              )}
              <output
                className={cn(
                  "min-w-[3.25rem] text-center text-xs font-medium tabular-nums text-white/70",
                  showDots && "sr-only",
                )}
              >
                {index + 1} / {p.count}
              </output>
            </nav>
            {last ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={p.onReplay}
                  aria-label="Replay the journey"
                  className={OUTLINE}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
                {links.map((link, i) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={i === 0 ? SOLID : OUTLINE}
                  >
                    {link.label}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={p.onNext}
                aria-keyshortcuts="ArrowRight"
                aria-label={`${nextLabel}: ${p.chapters[index + 1]?.title ?? ""}`}
                className={SOLID}
              >
                {nextLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
