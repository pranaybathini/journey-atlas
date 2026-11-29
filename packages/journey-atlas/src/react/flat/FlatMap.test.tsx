import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { motionValue } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";
import { FlatMap } from "./FlatMap";

const nonIndia = {
  schemaVersion: 1,
  profile: { title: "Northern lights" },
  stops: {
    reykjavik: { label: "Reykjavik", lat: 64.15, lon: -21.94 },
    nairobi: { label: "Nairobi", lat: -1.29, lon: 36.82, icon: "mountain" },
    auckland: { label: "Auckland", lat: -36.85, lon: 174.76, labelSide: "left" },
  },
  chapters: [
    {
      mode: "intro",
      when: "Always",
      title: "Hello",
      where: "Earth",
      lines: ["Hi."],
      view: "world",
    },
    {
      stop: "reykjavik",
      mode: "home",
      when: "2001",
      title: "Cold start",
      where: "Reykjavik",
      lines: ["Ice."],
      view: { stop: "reykjavik", range: 400, tilt: 0 },
    },
    {
      stop: "nairobi",
      mode: "flight",
      when: "2010",
      title: "Warm",
      where: "Nairobi",
      lines: ["Sun."],
      view: { stop: "nairobi", range: 400, tilt: 0 },
    },
    {
      stop: "auckland",
      mode: "train",
      when: "2020",
      title: "Far",
      where: "Auckland",
      lines: ["Sea."],
      view: { stop: "auckland", range: 400, tilt: 0 },
    },
  ],
  areas: [{ id: "rift", label: "Rift Valley", lat: 0, lon: 36 }],
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: (e: { contentRect: { width: number; height: number } }[]) => void) {}
      observe() {
        this.cb([{ contentRect: { width: 800, height: 500 } }]);
      }
      disconnect() {}
      unobserve() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount(content: unknown, c = motionValue(0)) {
  const view = render(
    <JourneyProvider content={content}>
      <FlatMap c={c} />
    </JourneyProvider>,
  );
  return { ...view, c };
}

describe("FlatMap", () => {
  it("renders a pin and an accessible name for every stop", () => {
    mount(structuredClone(nonIndia));
    for (const name of ["Reykjavik", "Nairobi", "Auckland"]) {
      expect(screen.getByRole("img", { name })).toBeTruthy();
    }
  });

  it("names the map from the journey", () => {
    mount(structuredClone(nonIndia));
    expect(screen.getByRole("group", { name: /Northern lights/ })).toBeTruthy();
  });

  it("draws the world's land and nothing specific to one country", () => {
    const { container } = mount(structuredClone(nonIndia));
    expect(container.querySelectorAll("path[data-land]")).toHaveLength(1);
    expect(container.textContent).not.toMatch(/India/i);
  });

  it("keeps the land outline one pixel wide at any zoom", () => {
    const { container } = mount(structuredClone(nonIndia));
    const land = container.querySelector("path[data-land]");
    expect(land?.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    for (const use of container.querySelectorAll("use"))
      expect(use.getAttribute("stroke")).toBeNull();
  });

  it("works for the sample journey too", () => {
    mount(structuredClone(sampleJson));
    expect(screen.getByRole("img", { name: "Lisbon" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Auckland" })).toBeTruthy();
  });

  it("shows area names", () => {
    const { container } = mount(structuredClone(nonIndia));
    expect(container.textContent).toContain("Rift Valley");
  });

  it("marks stops as reached once the story gets there", async () => {
    const { container, c } = mount(structuredClone(nonIndia));
    const reached = () =>
      container.querySelector('[data-stop="nairobi"] [data-reached]') as HTMLElement | null;
    expect(Number(reached()?.style.opacity ?? 0)).toBeLessThan(1);
    act(() => c.set(2));
    await waitFor(() => expect(Number(reached()?.style.opacity)).toBe(1));
  });

  it("copes with a one-chapter journey", () => {
    const doc = structuredClone(nonIndia) as { chapters: unknown[] };
    doc.chapters = doc.chapters.slice(0, 1);
    expect(() => mount(doc)).not.toThrow();
  });

  it("draws nothing until it has a size", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const { container } = mount(structuredClone(nonIndia));
    expect(container.querySelector("svg")).toBeNull();
  });
});
