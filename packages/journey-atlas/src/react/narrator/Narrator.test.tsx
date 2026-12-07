import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";
import { MAX_DOTS } from "./Bubble";
import { Narrator } from "./Narrator";
import type { NarratorAdapter } from "./adapter";

afterEach(cleanup);

const sample = () => structuredClone(sampleJson);

type Overrides = Partial<React.ComponentProps<typeof Narrator>>;

function mount(content: unknown, index: number, extra: Overrides = {}) {
  const props = {
    index,
    ready: true,
    reduce: true,
    onNext: vi.fn(),
    onPrev: vi.fn(),
    onJump: vi.fn(),
    onReplay: vi.fn(),
    ...extra,
  };
  const view = render(
    <JourneyProvider content={content}>
      <Narrator {...props} />
    </JourneyProvider>,
  );
  return { ...view, props };
}

describe("Narrator", () => {
  it("shows the chapter's title, place and mode", () => {
    const { container } = mount(sample(), 1);
    expect(container.textContent).toContain("Growing up");
    expect(container.textContent).toContain("Lisbon");
    expect(container.textContent).toContain("Home");
  });

  it("uses a declared custom mode's label", () => {
    const doc = sample() as { chapters: { mode: string }[] };
    const ch = doc.chapters[1];
    if (!ch) throw new Error("fixture changed");
    ch.mode = "ferry";
    const { container } = mount(doc, 1);
    expect(container.textContent).toContain("Ferry");
  });

  it("shows every line at once under reduced motion", () => {
    const { container } = mount(sample(), 2);
    expect(container.textContent).toContain("Spice, noise, mint tea.");
  });

  it("types the lines out when motion is allowed", () => {
    vi.useFakeTimers();
    try {
      const { container } = mount(sample(), 2, { reduce: false });
      expect(container.textContent).not.toContain("Spice, noise, mint tea.");
      for (let i = 0; i < 40; i++) {
        act(() => {
          vi.advanceTimersByTime(100);
        });
      }
      expect(container.textContent).toContain("Spice, noise, mint tea.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("hides links when the profile has none", () => {
    const doc = sample() as { profile: { links?: unknown } };
    doc.profile.links = undefined;
    const { container } = mount(doc, 5);
    expect(container.querySelector("a")).toBeNull();
  });

  it("renders each profile link safely on the last chapter", () => {
    const { container } = mount(sample(), 5);
    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(links[0]?.getAttribute("target")).toBe("_blank");
    expect(links[0]?.getAttribute("href")).toBe("https://example.com/mara");
    expect(links[0]?.textContent).toContain("Notes");
  });

  it("does not show links before the last chapter", () => {
    const { container } = mount(sample(), 2);
    expect(container.querySelector("a")).toBeNull();
  });

  it("reads the strip from the stop's photos and shows the credit", () => {
    const { container } = mount(sample(), 2);
    const thumbs = container.querySelectorAll("ul img");
    expect(thumbs).toHaveLength(1);
    expect(thumbs[0]?.getAttribute("src")).toBe("/photos/souk.jpg");
    expect(container.textContent).toContain("Mara");
  });

  it("has no strip for a stop without photos", () => {
    const { container } = mount(sample(), 1);
    expect(container.querySelector("ul img")).toBeNull();
  });

  it("opens a photo in a dialog and closes it again", async () => {
    mount(sample(), 2);
    fireEvent.click(screen.getByRole("button", { name: /photo/i }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("calls onNext, onPrev and onReplay", () => {
    const first = mount(sample(), 1);
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(first.props.onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /previous chapter/i }));
    expect(first.props.onPrev).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Chapter 4/ }));
    expect(first.props.onJump).toHaveBeenCalledWith(3);
    cleanup();
    const last = mount(sample(), 5);
    fireEvent.click(screen.getByRole("button", { name: /replay/i }));
    expect(last.props.onReplay).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /next/i })).toBeNull();
  });

  it("says where you are as text, and disables Previous on the first chapter", () => {
    mount(sample(), 3);
    expect(screen.getByRole("status").textContent).toBe("4 / 6");
    cleanup();
    mount(sample(), 0);
    expect(
      (screen.getByRole("button", { name: /previous chapter/i }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("marks the current chapter's dot", () => {
    mount(sample(), 3);
    expect(screen.getByRole("button", { name: /Chapter 4/ }).getAttribute("aria-current")).toBe(
      "step",
    );
  });

  it("hides the dots on a long journey and keeps the counter and arrows", () => {
    const doc = sample() as { chapters: Record<string, unknown>[] };
    const extra = doc.chapters[1];
    if (!extra) throw new Error("fixture changed");
    while (doc.chapters.length < MAX_DOTS + 1) doc.chapters.splice(1, 0, { ...extra });
    mount(doc, 2);
    expect(screen.queryByRole("button", { name: /^Chapter \d/ })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(`3 / ${doc.chapters.length}`);
    expect(screen.getByRole("button", { name: /previous chapter/i })).toBeTruthy();
  });

  it("tells the adapter the pose and whether to hold still", () => {
    const render_ = vi.fn(() => <span data-testid="who" />);
    const adapter: NarratorAdapter = { render: render_ };
    mount(sample(), 0, { narrator: adapter, reduce: true });
    expect(screen.getByTestId("who")).toBeTruthy();
    expect(render_).toHaveBeenCalledWith(expect.objectContaining({ pose: "wave", still: true }));
  });

  it("has no character slot when the narrator is null", () => {
    const { container } = mount(sample(), 1, { narrator: null });
    expect(container.querySelector("[data-narrator-character]")).toBeNull();
    expect(container.querySelector("[data-narrator-card]")).not.toBeNull();
  });

  it("falls back to idle when the chapter has no poses", () => {
    const render_ = vi.fn(() => null);
    mount(sample(), 1, { narrator: { render: render_ } });
    expect(render_).toHaveBeenCalledWith(expect.objectContaining({ pose: "idle" }));
  });

  it("escapes hostile text", () => {
    const doc = sample() as { chapters: { title: string }[] };
    const ch = doc.chapters[1];
    if (!ch) throw new Error("fixture changed");
    ch.title = "<script>alert(1)</script>";
    const { container } = mount(doc, 1);
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
  });

  it("shows the current chapter at once when chapters change faster than the card can animate", () => {
    // no animation frames run here: a card that waits for an exit animation before showing the
    // next chapter would stay on the old one (this happened on slow devices after a fast scroll)
    const content = sample();
    const { container, rerender, props } = mount(content, 5, { reduce: false });
    const show = (index: number) =>
      rerender(
        <JourneyProvider content={content}>
          <Narrator {...props} index={index} reduce={false} />
        </JourneyProvider>,
      );
    for (const i of [4, 3, 2, 1, 0]) show(i);
    expect(container.textContent).toContain("Hello");
    expect(container.textContent).not.toContain("Monsoon city");
  });

  it("keeps the previous button's icon from being squeezed (px-4 must not beat px-0)", () => {
    mount(sample(), 2);
    const cls = screen.getByRole("button", { name: /^Previous chapter/ }).className.split(" ");
    expect(cls).toContain("px-0");
    expect(cls).not.toContain("px-4");
  });
});
