import type { RefObject } from "react";
import { useJourney } from "../useJourney";

/**
 * The whole story as plain text, one full-screen block per chapter. Scrolling through the blocks
 * drives the map; the text itself is for screen readers and search engines. Content is rendered
 * as text only.
 *
 * Blocks are sized in `svh`, the viewport with the phone's toolbar showing. Unlike `dvh` it does not
 * change as the toolbar slides away while scrolling, which would shift every chapter's position
 * under the reader's finger and make the camera jump.
 */
export function StoryText({ listRef }: { listRef: RefObject<HTMLDivElement | null> }) {
  const { content, chapters } = useJourney();
  return (
    <div ref={listRef} className="relative z-10">
      {chapters.map((ch, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: chapters are a fixed ordered list and may share titles
        <section key={i} className="h-screen supports-[height:100svh]:h-[100svh]">
          <div className="sr-only">
            {i === 0 && <h1>{content.profile.title}</h1>}
            <h2>{ch.title}</h2>
            <p>
              {ch.when}. {ch.where}.{ch.distance && ` ${ch.distance}.`}
            </p>
            {ch.lines.map((line, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are a fixed ordered list and may repeat
              <p key={j}>{line}</p>
            ))}
            {ch.tools && <p>Tools: {ch.tools.join(", ")}.</p>}
          </div>
        </section>
      ))}
    </div>
  );
}
