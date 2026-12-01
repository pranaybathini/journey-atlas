import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const players = vi.hoisted(
  () =>
    [] as {
      el: HTMLElement;
      opts: Record<string, unknown>;
      calls: unknown[][];
      pet: { id: string };
    }[],
);

const choice = vi.hoisted(() => ({
  pet: null as string | null,
  listeners: new Set<() => void>(),
}));

vi.mock("sprite-buddy", () => ({
  loadPet: vi.fn(async (src: string) => ({ id: src })),
  loadPetList: vi.fn(async (src: string) =>
    src.endsWith("index.json")
      ? [
          { id: "a", name: "A", src: "/pets/a/" },
          { id: "b", name: "B", src: "/pets/b/" },
        ]
      : [{ id: src, name: src, src }],
  ),
  getSettings: () => ({ pet: choice.pet }),
  listCustomPets: async () => [{ id: "mine" }],
  onSettings: (fn: () => void) => {
    choice.listeners.add(fn);
    fn();
    return () => choice.listeners.delete(fn);
  },
  onCustomPets: () => () => {},
  PetPlayer: class {
    calls: unknown[][] = [];
    pet: { id: string };
    constructor(
      readonly el: HTMLElement,
      _pet: unknown,
      readonly opts: Record<string, unknown>,
    ) {
      this.pet = _pet as { id: string };
      players.push(this);
    }
    setState(s: unknown) {
      this.calls.push(["state", s]);
    }
    setWidth(w: unknown) {
      this.calls.push(["width", w]);
    }
    setStill(s: unknown) {
      this.calls.push(["still", s]);
    }
    destroy() {
      this.calls.push(["destroy"]);
    }
  },
}));

import { spriteBuddyNarrator } from "./index";

afterEach(() => {
  cleanup();
  players.length = 0;
  choice.pet = null;
});

const show = (
  url: string,
  pose: "wave" | "point" | "thumbsUp" | "yes" | "idle" | "dance",
  still = false,
) => spriteBuddyNarrator(url).render({ pose, width: 120, still });

describe("spriteBuddyNarrator", () => {
  it("plays the pet with the pose's animation at the given width", async () => {
    render(show("/pets/blip", "point"));
    await waitFor(() => expect(players).toHaveLength(1));
    expect(players[0]?.opts).toMatchObject({ state: "review", width: 120, still: false });
  });

  it.each([
    ["wave", "wave"],
    ["point", "review"],
    ["thumbsUp", "wave"],
    ["yes", "jump"],
    ["idle", "idle"],
    ["dance", "running"],
  ] as const)("maps the %s pose to the %s animation", async (pose, state) => {
    render(show("/pets/blip", pose));
    await waitFor(() => expect(players).toHaveLength(1));
    expect(players[0]?.opts.state).toBe(state);
  });

  it("holds still when asked", async () => {
    render(show("/pets/blip", "wave", true));
    await waitFor(() => expect(players).toHaveLength(1));
    expect(players[0]?.opts.still).toBe(true);
  });

  it("hides the sprite from assistive technology and cleans up", async () => {
    const { container, unmount } = render(show("/pets/blip", "idle"));
    await waitFor(() => expect(players).toHaveLength(1));
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    unmount();
    expect(players[0]?.calls).toContainEqual(["destroy"]);
  });

  it("does not throw when the pet cannot be loaded", async () => {
    const mod = await import("sprite-buddy");
    vi.mocked(mod.loadPet).mockRejectedValueOnce(new Error("404"));
    expect(() => render(show("/missing", "idle"))).not.toThrow();
    await new Promise((r) => setTimeout(r, 10));
    expect(players).toHaveLength(0);
  });

  it("shows the first pet of a list until the visitor picks one", async () => {
    render(show("/pets/index.json", "idle"));
    await waitFor(() => expect(players).toHaveLength(1));
    expect(players[0]?.pet.id).toBe("/pets/a/");
    act(() => {
      choice.pet = "b";
      for (const fn of choice.listeners) fn();
    });
    await waitFor(() => expect(players).toHaveLength(2));
    expect(players[1]?.pet.id).toBe("/pets/b/");
    expect(players[0]?.calls).toContainEqual(["destroy"]);
  });

  it("uses a pet the visitor uploaded", async () => {
    choice.pet = "mine";
    render(show("/pets/index.json", "idle"));
    await waitFor(() => expect(players.at(-1)?.pet.id).toBe("mine"));
  });
});
