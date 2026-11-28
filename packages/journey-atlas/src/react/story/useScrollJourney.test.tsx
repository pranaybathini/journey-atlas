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
