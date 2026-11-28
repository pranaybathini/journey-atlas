import { useEffect, useRef } from "react";
import { PetPlayer, type PetState, loadPet } from "sprite-buddy";
import type { Pose } from "../../core";
import type { NarratorAdapter } from "../narrator/adapter";

const STATE: Record<Pose, PetState> = {
  wave: "wave",
  point: "review",
  thumbsUp: "wave",
  yes: "jump",
  idle: "idle",
  dance: "running",
};

type Props = { petUrl: string; pose: Pose; width: number; still: boolean };

function BuddySprite({ petUrl, pose, width, still }: Props) {
  const el = useRef<HTMLSpanElement>(null);
  const player = useRef<PetPlayer | null>(null);
  const latest = useRef({ pose, width, still });
  latest.current = { pose, width, still };

  useEffect(() => {
    let live = true;
    loadPet(petUrl)
      .then((pet) => {
        const node = el.current;
        if (!live || !node) return;
        const now = latest.current;
        player.current = new PetPlayer(node, pet, {
          width: now.width,
          state: STATE[now.pose],
          still: now.still,
        });
      })
      .catch(() => {
        // a pet that fails to load leaves the narrator's slot empty; the text still reads
      });
    return () => {
      live = false;
      player.current?.destroy();
      player.current = null;
    };
  }, [petUrl]);

  useEffect(() => player.current?.setState(STATE[pose]), [pose]);
  useEffect(() => player.current?.setWidth(width), [width]);
  useEffect(() => player.current?.setStill(still), [still]);

  return <span ref={el} aria-hidden="true" style={{ display: "block" }} />;
}

/**
 * A narrator drawn by a sprite-buddy pet. `petUrl` is a pet folder or `pet.json`. Poses map to the
 * pet's animations; `still` stops the animation (the player also honours reduced motion itself).
 */
export function spriteBuddyNarrator(petUrl: string): NarratorAdapter {
  return { render: (p) => <BuddySprite petUrl={petUrl} {...p} /> };
}
