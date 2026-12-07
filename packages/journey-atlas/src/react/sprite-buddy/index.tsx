import { useEffect, useRef, useState } from "react";
import {
  type Pet,
  PetPlayer,
  type PetState,
  getSettings,
  listCustomPets,
  loadPet,
  loadPetList,
  onCustomPets,
  onSettings,
} from "sprite-buddy";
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

/** The pet the visitor picked in sprite-buddy's settings, else the first of the site's. */
async function chosenPet(petUrl: string): Promise<Pet> {
  const id = getSettings().pet;
  if (id) {
    // storage can be blocked; the site's own pet then stands in
    const own = await listCustomPets().catch(() => []);
    const mine = own.find((p) => p.id === id);
    if (mine) return mine;
  }
  const entries = await loadPetList(petUrl);
  const entry = entries.find((e) => e.id === id) ?? entries[0];
  if (!entry) throw new Error(`No pets listed at ${petUrl}`);
  return loadPet(entry.src);
}

/** Changes whenever the visitor picks another pet or edits their own. */
function usePetChoice(): string {
  const [choice, setChoice] = useState(0);
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const stopSettings = onSettings(() => setId(getSettings().pet));
    const stopPets = onCustomPets(() => setChoice((n) => n + 1));
    return () => {
      stopSettings();
      stopPets();
    };
  }, []);
  return `${id ?? ""}:${choice}`;
}

function BuddySprite({ petUrl, pose, width, still }: Props) {
  const el = useRef<HTMLSpanElement>(null);
  const player = useRef<PetPlayer | null>(null);
  const latest = useRef({ pose, width, still });
  latest.current = { pose, width, still };
  const choice = usePetChoice();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new choice must reload the pet
  useEffect(() => {
    let live = true;
    chosenPet(petUrl)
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
  }, [petUrl, choice]);

  useEffect(() => player.current?.setState(STATE[pose]), [pose]);
  useEffect(() => player.current?.setWidth(width), [width]);
  useEffect(() => player.current?.setStill(still), [still]);

  return <span ref={el} aria-hidden="true" style={{ display: "block" }} />;
}

/**
 * A narrator drawn by a sprite-buddy pet. `petUrl` is a pet folder, a `pet.json`, or a pet list
 * (`index.json`). A visitor who picked or uploaded a pet in sprite-buddy's settings (`<BuddyLab>`)
 * on the same site gets that one. Poses map to the pet's animations; `still` stops the animation
 * (the player also honours reduced motion itself).
 */
export function spriteBuddyNarrator(petUrl: string): NarratorAdapter {
  return { render: (p) => <BuddySprite petUrl={petUrl} {...p} /> };
}
