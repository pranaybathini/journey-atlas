import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";
import { Labels } from "./Labels";

afterEach(cleanup);

const noBind = () => () => {};
const sample = () => structuredClone(sampleJson);

function mount(content: unknown, leg = -1) {
  return render(
    <JourneyProvider content={content}>
      <Labels bind={noBind} leg={leg} />
    </JourneyProvider>,
  );
}

describe("Labels", () => {
  it("renders one pin per stop", () => {
    const { container } = mount(sample());
    expect(container.querySelectorAll("[data-stop]")).toHaveLength(5);
  });

  it("uses the stop's icon, falling back to a map pin", () => {
    const { container } = mount(sample());
    const icon = (id: string) =>
      container.querySelector(`[data-stop="${id}"] svg`)?.getAttribute("class") ?? "";
    expect(icon("lisbon")).toContain("lucide-house");
    expect(icon("nairobi")).toContain("lucide-mountain");
    expect(icon("marrakesh")).toContain("lucide-map-pin");
  });

  it("puts the label on the stop's side, defaulting to right", () => {
    const { container } = mount(sample());
    const side = (id: string) =>
      container.querySelector(`[data-stop="${id}"] [data-label]`)?.getAttribute("data-side");
    expect(side("lisbon")).toBe("left");
    expect(side("mumbai")).toBe("right");
    expect(side("nairobi")).toBe("right");
  });

  it("shows the stop's label text", () => {
    const { container } = mount(sample());
    expect(container.querySelector('[data-stop="nairobi"]')?.textContent).toContain("Nairobi");
  });

  it("renders area names", () => {
    const { container } = mount(sample());
    expect(container.querySelector('[data-area="east-africa"]')?.textContent).toBe("East Africa");
  });

  it("shows the traveller with the active leg's mode emoji", () => {
    const { container } = mount(sample(), 1);
    expect(container.querySelector("[data-traveller]")?.textContent).toContain("🚆");
  });

  it("renders only the pin for a one-stop journey", () => {
    const { legs: _legs, areas: _areas, ...rest } = sample();
    const one = {
      ...rest,
      chapters: rest.chapters.slice(0, 2),
      stops: { lisbon: rest.stops.lisbon },
    };
    const { container } = mount(one);
    expect(container.querySelectorAll("[data-stop]")).toHaveLength(1);
    expect(container.querySelector("[data-traveller]")).toBeNull();
    expect(container.querySelector("[data-area]")).toBeNull();
  });
});
