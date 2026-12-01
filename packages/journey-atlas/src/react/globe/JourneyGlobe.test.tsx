import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";

const seen = vi.hoisted(() => ({
  canvas: undefined as Record<string, unknown> | undefined,
  monitor: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@react-three/fiber", () => ({
  Canvas: (props: Record<string, unknown> & { children?: ReactNode }) => {
    seen.canvas = props;
    return props.children;
  },
}));
vi.mock("@react-three/drei", () => ({
  PerformanceMonitor: (props: Record<string, unknown>) => {
    seen.monitor = props;
    return null;
  },
}));
vi.mock("./GlobeScene", () => ({ GlobeScene: () => null }));

import { motionValue } from "framer-motion";
import { JourneyGlobe } from "./JourneyGlobe";

afterEach(cleanup);

const assets = { earthTexture: "/earth.webp", attribution: "Imagery: someone" };

function mount(extra: Record<string, unknown> = {}) {
  return render(
    <JourneyProvider content={structuredClone(sampleJson)}>
      <JourneyGlobe c={motionValue(0)} compact={false} assets={assets} {...extra} />
    </JourneyProvider>,
  );
}

describe("JourneyGlobe", () => {
  it("renders on demand, with antialiasing only on large screens", () => {
    mount();
    expect(seen.canvas?.frameloop).toBe("demand");
    expect((seen.canvas?.gl as { antialias: boolean }).antialias).toBe(true);
  });

  it("skips antialiasing on phones", () => {
    mount({ compact: true });
    expect((seen.canvas?.gl as { antialias: boolean }).antialias).toBe(false);
  });

  it("steps the pixel ratio down when performance drops", () => {
    mount();
    expect(seen.canvas?.dpr).toEqual([1, 2]);
    expect(typeof seen.monitor?.onDecline).toBe("function");
  });

  it("drops to a pixel ratio of 1 on decline and stays there (no flip-flopping between two sizes)", () => {
    mount();
    const monitor = seen.monitor as { onDecline: () => void; onIncline?: () => void };
    expect(monitor.onIncline).toBeUndefined();
    act(() => monitor.onDecline());
    expect(seen.canvas?.dpr).toEqual([1, 1]);
  });

  it("uses a lower pixel ceiling when compact", () => {
    mount({ compact: true });
    expect(seen.canvas?.dpr).toEqual([1, 1.5]);
  });

  it("shows the attribution when given and nothing when absent", () => {
    const { container, rerender } = mount();
    expect(container.textContent).toContain("Imagery: someone");
    rerender(
      <JourneyProvider content={structuredClone(sampleJson)}>
        <JourneyGlobe c={motionValue(0)} compact={false} assets={{ earthTexture: "/e.webp" }} />
      </JourneyProvider>,
    );
    expect(container.textContent).not.toContain("Imagery");
  });

  it("hides the attribution when showAttribution is false", () => {
    const { container } = mount({ assets: { ...assets, showAttribution: false } });
    expect(container.textContent).not.toContain("Imagery: someone");
  });
});
