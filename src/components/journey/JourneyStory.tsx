'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { CHAPTERS, N_CHAPTERS } from './journey/chapters';
import { flightLength } from './journey/flightPath';
import Narrator from './journey/Narrator';

const JourneyGlobe = dynamic(() => import('./journey/JourneyGlobe'), { ssr: false });
const FlatMap = dynamic(() => import('./journey/FlatMap'), { ssr: false });

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * The About page: a full-screen map, narrated by Pranay's droid. Scrolling moves through the
 * chapters (each is one screen of scroll), and the Next button or the end of the intro glides
 * the scroll there for you. The story is also in the page as plain text, for screen readers
 * and search engines; the bubble on screen is the visual version of it.
 */
/**
 * Seconds to glide from chapter a to chapter b. Map flyTo animations take longer for longer trips,
 * so this adds up the van Wijk length of each flight on the way. The walk next door takes just over
 * a second and the train to Prayagraj about three and a half.
 */
function glideTime(a: number, b: number) {
  let S = 0;
  for (let i = Math.min(a, b); i < Math.max(a, b); i++) S += flightLength(CHAPTERS[i].view, CHAPTERS[i + 1].view);
  return Math.min(4.2, Math.max(1.2, 1.1 + 0.3 * S));
}

export default function JourneyStory() {
  const listRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  const [renderer, setRenderer] = useState<'pending' | '3d' | 'flat'>('pending');
  const [compact, setCompact] = useState(false);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const { scrollY } = useScroll();
  const stops = useMotionValue<number[]>([]);
  const glide = useRef<AnimationPlaybackControls | null>(null);
  /** Where the glide last put the page; any other scroll position means someone else moved it. */
  const glideAt = useRef<number | null>(null);
  const autoDived = useRef(false);

  useEffect(() => {
    const webgl = hasWebGL();
    setRenderer(webgl ? '3d' : 'flat');
    setCompact(window.matchMedia('(max-width: 767px)').matches);
    if (!webgl) setReady(true);
    // never leave the droid silent if a texture is slow
    const id = window.setTimeout(() => setReady(true), 6000);
    return () => window.clearTimeout(id);
  }, []);

  // A chapter is current when its full-height block fills the viewport.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const kids = Array.from(list.children) as HTMLElement[];
      stops.set(kids.map((el) => el.getBoundingClientRect().top + window.scrollY));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [stops]);

  const raw = useTransform(() => {
    const y = scrollY.get();
    const s = stops.get();
    if (s.length < N_CHAPTERS || y <= s[0]) return 0;
    for (let i = 0; i < N_CHAPTERS - 1; i++) {
      if (y < s[i + 1]) return i + (y - s[i]) / (s[i + 1] - s[i]);
    }
    return N_CHAPTERS - 1;
  });
  useMotionValueEvent(raw, 'change', (v) => {
    const next = Math.round(v);
    setIndex((prev) => (prev === next ? prev : next));
  });
  // tiny restDelta: at village scale 1% of a 1,000 km leg is a visible gap
  const sprung = useSpring(raw, { stiffness: 90, damping: 26, mass: 0.6, restDelta: 0.00001, restSpeed: 0.00001 });
  // Reduced motion: no flights, the camera cuts from chapter to chapter.
  const c = useTransform(() => (reduce ? Math.round(raw.get()) : sprung.get()));

  // the reader taking over the scroll cancels any glide in progress
  useEffect(() => {
    const stop = () => {
      glide.current?.stop();
      glideAt.current = null;
    };
    const onScroll = () => {
      if (glideAt.current !== null && Math.abs(window.scrollY - glideAt.current) > 2) stop();
    };
    const events = ['wheel', 'touchstart', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      events.forEach((e) => window.removeEventListener(e, stop));
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const goTo = useCallback(
    (i: number, duration = 2) => {
      const top = stops.get()[i];
      if (top === undefined) return;
      glide.current?.stop();
      glideAt.current = null;
      if (reduce) {
        window.scrollTo({ top, behavior: 'instant' });
        return;
      }
      glide.current = animate(window.scrollY, top, {
        duration,
        // linear on purpose: each camera flight already eases in and out, and easing the scroll
        // as well would make every trip crawl at both ends and rush through the middle
        ease: 'linear',
        onUpdate: (v) => {
          // someone else moved the page since our last frame: let them have it
          if (glideAt.current !== null && Math.abs(window.scrollY - glideAt.current) > 2) {
            glide.current?.stop();
            glideAt.current = null;
            return;
          }
          window.scrollTo({ top: v, behavior: 'instant' });
          glideAt.current = window.scrollY;
        },
        onComplete: () => (glideAt.current = null),
      });
    },
    [stops, reduce]
  );

  // The intro ends with the droid pointing at the Earth: hold a beat, then dive to the school.
  const onIntroDone = useCallback(() => {
    if (autoDived.current || reduce) return;
    autoDived.current = true;
    window.setTimeout(() => {
      if (window.scrollY < 8) goTo(1, 3.6);
    }, 2600);
  }, [goTo, reduce]);

  return (
    <div className="relative">
      <div className="fixed inset-0 z-0 bg-[#03060d]">
        {renderer === '3d' && <JourneyGlobe c={c} compact={compact} onReady={() => setReady(true)} />}
        {renderer === 'flat' && <FlatMap c={c} />}
      </div>

      <Narrator
        index={index}
        ready={ready}
        reduce={reduce}
        onNext={() => goTo(Math.min(N_CHAPTERS - 1, index + 1), index === 0 ? 3.6 : glideTime(index, index + 1))}
        onJump={(i) => goTo(i, glideTime(index, i))}
        onIntroDone={onIntroDone}
        onReplay={() => {
          autoDived.current = false;
          goTo(0, 3);
        }}
      />

      {/* one screen of scroll per chapter; the text is for screen readers and search */}
      <div ref={listRef} className="relative z-10">
        {CHAPTERS.map((ch, i) => (
          <section key={ch.title} className="h-[100dvh]">
            <div className="sr-only">
              {i === 0 ? <h1>About Pranay Bathini</h1> : <h2>{ch.title}</h2>}
              <p>
                {ch.when}. {ch.where}.{ch.distance && ` ${ch.distance}.`}
              </p>
              {ch.lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
              {ch.tools && <p>Tools: {ch.tools.join(', ')}.</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
