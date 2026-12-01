import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";
import { type ScrollJourney, useScrollJourney } from "./useScrollJourney";

const SECTION = 800;
let latest: ScrollJourney | undefined;
let scrollTo: ReturnType<typeof vi.fn>;

function Harness({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  latest = useScrollJourney(ref, { reduce });
  return (
    <div ref={ref}>
      {["a", "b", "c", "d", "e", "f"].map((id) => (
        <section key={id} />
      ))}
    </div>
  );
}

function mount(reduce: boolean) {
  return render(
    <JourneyProvider content={structuredClone(sampleJson)}>
      <Harness reduce={reduce} />
    </JourneyProvider>,
  );
}

function scrollToY(y: number) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

beforeEach(() => {
  scrollTo = vi.fn((arg: ScrollToOptions | number) => {
    const top = typeof arg === "number" ? arg : (arg.top ?? 0);
    Object.defineProperty(window, "scrollY", { value: top, configurable: true });
  });
  vi.stubGlobal("scrollTo", scrollTo);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const i = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0;
    return { top: i * SECTION - window.scrollY } as DOMRect;
  });
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  latest = undefined;
});

describe("useScrollJourney", () => {
  it("maps the scroll position to the nearest chapter", () => {
    mount(true);
    expect(latest?.index).toBe(0);
    scrollToY(SECTION * 3);
    expect(latest?.index).toBe(3);
    scrollToY(SECTION * 2 + 500);
    expect(latest?.index).toBe(3);
    scrollToY(SECTION * 2 + 300);
    expect(latest?.index).toBe(2);
  });

  it("makes c integer-valued under reduced motion", () => {
    mount(true);
    for (const y of [0, 300, 1200, 2500, 4100]) {
      scrollToY(y);
      expect(Number.isInteger(latest?.c.get())).toBe(true);
    }
    scrollToY(SECTION * 1.5);
    expect(latest?.c.get()).toBe(2);
  });

  it("jumps straight to a chapter under reduced motion", () => {
    mount(true);
    act(() => latest?.goTo(4));
    expect(scrollTo).toHaveBeenCalledWith({ top: SECTION * 4, behavior: "instant" });
  });

  it("glides to a chapter", async () => {
    mount(false);
    act(() => latest?.goTo(2, 0.2));
    await waitFor(() => expect(window.scrollY).toBe(SECTION * 2));
  });

  it("ignores a chapter that does not exist", () => {
    mount(true);
    act(() => latest?.goTo(99));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("cancels a glide when the reader scrolls with the wheel", async () => {
    mount(false);
    act(() => latest?.goTo(5, 2));
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    act(() => {
      window.dispatchEvent(new Event("wheel"));
    });
    const calls = scrollTo.mock.calls.length;
    await new Promise((r) => setTimeout(r, 120));
    expect(scrollTo.mock.calls.length).toBe(calls);
  });

  it("lets go when something else moves the page", async () => {
    mount(false);
    act(() => latest?.goTo(5, 2));
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    scrollToY(10);
    const calls = scrollTo.mock.calls.length;
    await new Promise((r) => setTimeout(r, 120));
    expect(scrollTo.mock.calls.length).toBeLessThanOrEqual(calls + 1);
    expect(window.scrollY).toBeLessThan(SECTION);
  });
});

describe("camera follow", () => {
  const FRAME = 16; // the interval fake timers use for animation frames

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Runs frames until `seconds` pass, returning the camera position after each. */
  function fly(seconds: number): number[] {
    const trace: number[] = [];
    for (let t = 0; t < seconds * 1000; t += FRAME) {
      act(() => {
        vi.advanceTimersByTime(FRAME);
      });
      trace.push(latest?.c.get() ?? Number.NaN);
    }
    return trace;
  }

  it("takes time to fly across all chapters after a hard flick, never faster than the leg limit", () => {
    mount(false);
    scrollToY(SECTION * 5); // the whole story in one flick
    const trace = fly(40);
    const speeds = trace.map((v, i) => Math.abs(v - (trace[i - 1] ?? 0)) * (1000 / FRAME));
    // the fastest any leg may fly is 1.15 / 1.2 s = 0.96 chapters a second (the shortest glide)
    expect(Math.max(...speeds)).toBeLessThan(0.96 * 1.05);
    const arrived = trace.findIndex((v) => Math.abs(v - 5) < 1e-3);
    expect(arrived).toBeGreaterThan(-1);
    expect((arrived * FRAME) / 1000).toBeGreaterThan(5 / 0.96 - 0.5); // not a blink: seconds, not milliseconds
  });

  it("never overshoots the chapter it is flying to", () => {
    mount(false);
    scrollToY(SECTION * 3);
    for (const v of fly(20)) expect(v).toBeLessThanOrEqual(3 + 1e-9);
  });

  it("starts where the page is, without flying in from the start", () => {
    Object.defineProperty(window, "scrollY", { value: SECTION * 2, configurable: true });
    mount(false);
    expect(latest?.c.get()).toBeCloseTo(2, 3);
  });

  it("comes to rest and stops scheduling frames", () => {
    mount(false);
    scrollToY(SECTION);
    fly(10);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps real time on a slow device: a 5 fps frame rate does not slow the flight down", () => {
    vi.useRealTimers();
    // drive animation frames by hand, 200 ms apart, like a renderer struggling at 5 fps
    let now = 1000;
    const queue: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => queue.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    mount(false);
    scrollToY(SECTION * 2);
    let arrivedAt = Number.NaN;
    for (let i = 0; i < 200 && Number.isNaN(arrivedAt); i++) {
      now += 200;
      const frame = queue.splice(0);
      act(() => {
        for (const cb of frame) cb(now);
      });
      if (Math.abs((latest?.c.get() ?? 0) - 2) < 1e-3) arrivedAt = i * 0.2;
    }
    expect(arrivedAt).toBeGreaterThan(0);
    // the dive (3.6 s) plus one more leg, at a 1.15 margin: about 5 to 8 s. A tight frame clamp
    // would stretch it several times over.
    expect(arrivedAt).toBeLessThan(9);
  });
});
