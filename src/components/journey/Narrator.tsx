'use client';

/**
 * Pranay's droid (the BDX Droid pet) and its speech bubble, pinned to the bottom-left over the map. The bubble types
 * out the current chapter's lines one after another; the droid's gesture follows the line.
 * The bubble text is decorative (aria-hidden): the same story is in the page as plain text.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import PetSprite from '@/components/mage/PetSprite';
import { BUILTIN_PETS, type PetState } from '@/components/mage/petStore';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ExternalLink, Github, Linkedin, Map as MapIcon, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CHAPTERS, MODES, N_CHAPTERS, type Pose, type StopId } from './chapters';
import PHOTOS from './photos.json';

type Photo = { src: string; thumb: string; pano: boolean; width: number; height: number; caption: string; by: string; license: string; url: string };
const photosFor = (id?: StopId) => (id ? ((PHOTOS as Partial<Record<StopId, Photo[]>>)[id] ?? []) : []);

/** The narrator is the BDX Droid pet, and each of the story's gestures maps to one of its animations. */
const DROID = BUILTIN_PETS.find((p) => p.id === 'pet-reference-robot') ?? BUILTIN_PETS[0];
const POSE_STATE: Record<Pose, PetState> = { wave: 'wave', point: 'review', thumbsUp: 'wave', yes: 'jump', idle: 'idle', dance: 'running' };

/** Sprite width for the current screen, matching the slot beside the speech bubble. */
function useDroidWidth() {
  const [w, setW] = useState(104);
  useEffect(() => {
    const set = () => setW(window.innerWidth >= 1024 ? 210 : window.innerWidth >= 640 ? 170 : 104);
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, []);
  return w;
}
const PhotoSphere = dynamic(() => import('./PhotoSphere'), { ssr: false });

const CPS = 44; // typed characters per second
const LINE_GAP = 650; // ms between lines

type Props = {
  index: number;
  /** The map has loaded; the droid starts talking. */
  ready: boolean;
  reduce: boolean;
  onNext: () => void;
  /** Jump straight to a chapter. */
  onJump: (i: number) => void;
  /** Called once the intro's lines have all been said. */
  onIntroDone: () => void;
  /** Back to the start, to watch the journey again. */
  onReplay: () => void;
};

export default function Narrator({ index, ready, reduce, onNext, onJump, onIntroDone, onReplay }: Props) {
  const ch = CHAPTERS[index];
  const [line, setLine] = useState(0);
  const [chars, setChars] = useState(0);
  const [open, setOpen] = useState<Photo | null>(null);
  const photos = photosFor(ch.photos);
  const introDone = useRef(onIntroDone);
  introDone.current = onIntroDone;

  // new chapter: start from its first line
  useEffect(() => {
    setLine(reduce ? ch.lines.length - 1 : 0);
    setChars(reduce ? ch.lines[ch.lines.length - 1].length : 0);
  }, [index, reduce, ch]);

  // typewriter, then a short pause, then the next line
  useEffect(() => {
    if (!ready || reduce) return;
    // for one render after a chapter change, `line` can still point past this chapter's lines
    const text = ch.lines[line];
    if (text === undefined) return;
    if (chars < text.length) {
      const id = window.setTimeout(() => setChars((n) => n + 1), 1000 / CPS);
      return () => window.clearTimeout(id);
    }
    if (line < ch.lines.length - 1) {
      const id = window.setTimeout(() => {
        setLine((l) => l + 1);
        setChars(0);
      }, LINE_GAP);
      return () => window.clearTimeout(id);
    }
  }, [ready, reduce, chars, line, ch]);

  const finished = line === ch.lines.length - 1 && chars >= ch.lines[line]?.length;
  useEffect(() => {
    if (finished && index === 0 && ready) introDone.current();
  }, [finished, index, ready]);

  const skip = () => {
    setLine(ch.lines.length - 1);
    setChars(ch.lines[ch.lines.length - 1].length);
  };

  const Icon = MODES[ch.mode].icon;
  const last = index === N_CHAPTERS - 1;
  const droidWidth = useDroidWidth();
  const pose = ready ? ch.poses[Math.min(line, ch.poses.length - 1)] : 'idle';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-start px-3 pb-3 sm:flex-row sm:items-end sm:px-6 sm:pb-6 lg:px-10">
      <div className="relative -mb-1 ml-2 h-[104px] w-[104px] shrink-0 sm:-mr-5 sm:mb-0 sm:ml-0 sm:h-[230px] sm:w-[190px] lg:h-[270px] lg:w-[226px]" aria-hidden>
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          <PetSprite pet={DROID} state={POSE_STATE[pose]} width={droidWidth} still={reduce} />
        </div>
      </div>

      <div data-narrator-card className="pointer-events-auto relative w-full min-w-0 sm:mb-12 sm:w-auto sm:max-w-[30rem] sm:flex-1">
        {/* tail, pointing at the droid */}
        <span aria-hidden className="absolute -top-[7px] left-12 h-4 w-4 rotate-45 rounded-[3px] bg-background/90 ring-1 ring-border/60 [clip-path:polygon(0_0,100%_0,0_100%)] sm:-left-[7px] sm:bottom-7 sm:top-auto sm:[clip-path:polygon(0_0,0_100%,100%_100%)]" />
        <div className="rounded-2xl bg-background/90 p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.65)] ring-1 ring-border/60 backdrop-blur-xl sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={index}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reduce ? 0.12 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <div aria-hidden onClick={finished ? undefined : skip} className={cn(!finished && 'cursor-pointer')}>
                <p
                  className={cn(
                    'text-balance font-display font-bold leading-[1.05] tracking-[-0.02em] text-foreground',
                    index === 0 ? 'text-[1.9rem] sm:text-[2.6rem]' : 'text-xl sm:text-2xl'
                  )}
                >
                  {ch.title}
                </p>
                <p className={cn('font-medium text-foreground/70', index === 0 ? 'mt-1.5 text-sm sm:text-base' : 'mt-1 text-[13px] sm:text-sm')}>
                  {ch.where}
                </p>
                {index > 0 && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium tabular-nums text-primary">
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
                    <span>{MODES[ch.mode].label}</span>
                    {ch.distance && (
                      <>
                        <span className="text-muted-foreground/60">·</span>
                        <span>{ch.distance}</span>
                      </>
                    )}
                    <span className="text-muted-foreground/60">·</span>
                    <span className="text-muted-foreground">{ch.when}</span>
                  </p>
                )}
                <div className={cn('space-y-2 text-[14px] leading-relaxed text-foreground/85 sm:text-[15px]', index === 0 ? 'mt-4' : 'mt-3')}>
                  {ch.lines.map((text, i) =>
                    i > line ? null : (
                      <p key={i}>
                        {i < line ? text : text.slice(0, chars)}
                        {i === line && !finished && ready && !reduce && (
                          <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-primary" />
                        )}
                      </p>
                    )
                  )}
                </div>
              </div>
              {photos.length > 0 && (
                <div className="mt-3">
                  <ul className="flex gap-1.5">
                    {photos.map((p) => (
                      <li key={p.src} className="w-[calc((100%-0.75rem)/3)]">
                        <button
                          type="button"
                          onClick={() => setOpen(p)}
                          aria-label={`${p.pano ? '360° view' : 'Photo'}: ${p.caption}`}
                          className="group relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted ring-1 ring-border/60 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.thumb}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                          />
                          {p.pano && (
                            <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white">360°</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Tap a photo to see it larger, with credits.</p>
                </div>
              )}
              {ch.tools && (
                <ul
                  aria-hidden
                  className={cn('mt-3 flex flex-wrap gap-1.5 transition-opacity duration-500', finished ? 'opacity-100' : 'opacity-0')}
                >
                  {ch.tools.map((t) => (
                    <li key={t} className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 text-[12px] font-medium text-foreground/75">
                      {t}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <nav aria-label="Chapters" className="-ml-1.5 flex shrink-0">
                  {CHAPTERS.map((c, i) => (
                    <button
                      key={c.title}
                      type="button"
                      onClick={() => onJump(i)}
                      aria-label={`Chapter ${i + 1}: ${c.title}`}
                      aria-current={i === index ? 'step' : undefined}
                      className="group flex h-7 items-center rounded-full px-[3px] outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-300',
                          i === index ? 'w-5 bg-primary' : 'w-1.5 bg-foreground/20 group-hover:bg-foreground/45'
                        )}
                      />
                    </button>
                  ))}
                </nav>
                {last ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onReplay}
                      aria-label="Replay the journey"
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold text-foreground ring-1 ring-border outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98] sm:px-3.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Replay</span>
                    </button>
                    <a
                      href="https://linkedin.com/in/pranaybathini"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-foreground px-4 text-[13px] font-semibold text-background outline-none transition-[transform,background-color] hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98]"
                    >
                      <Linkedin className="h-3.5 w-3.5" />
                      Get in touch
                    </a>
                    <a
                      href="https://github.com/pranaybathini"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="GitHub"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-border outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98]"
                    >
                      <Github className="h-4 w-4" />
                    </a>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onNext}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background outline-none transition-[transform,background-color] hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98]"
                  >
                    {index === 0 ? 'Show me' : index === N_CHAPTERS - 2 ? 'Overview' : 'Next'}
                    {index === N_CHAPTERS - 2 ? <MapIcon className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      {typeof document !== 'undefined' && createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            onClick={() => setOpen(null)}
            role="dialog"
            aria-label="Photo"
          >
            <motion.figure
              initial={reduce ? false : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-black ring-1 ring-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              {open.pano ? (
                <div className="relative aspect-[4/3] w-full sm:aspect-[16/9]" aria-label={`360° view: ${open.caption}`}>
                  <PhotoSphere src={open.src} reduce={reduce} />
                  <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/85">
                    Drag to look around
                  </span>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={open.src} alt={open.caption} width={open.width} height={open.height} className="h-auto w-full" />
              )}
              <figcaption className="flex flex-col gap-1 px-4 py-3 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <span className="min-w-0">
                  <span className="font-semibold text-white">{open.caption}</span>
                  <span className="block truncate">
                    {open.by}
                    {open.license && ` · ${open.license}`}
                  </span>
                </span>
                {open.url && (
                  <a href={open.url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 font-semibold text-white hover:underline">
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </figcaption>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
      )}
    </div>
  );
}
