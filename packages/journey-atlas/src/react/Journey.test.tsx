import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../test/fixtures/sample.json";
import { Journey } from "./Journey";

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const assets = { earthTexture: "/earth.webp" };
const sample = () => structuredClone(sampleJson);

describe("Journey", () => {
  it("renders the story text and narrator without WebGL", () => {
    const { container } = render(<Journey content={sample()} assets={assets} />);
    expect(container.querySelector("h1")?.textContent).toBe("Mara's Journey");
    expect(container.querySelectorAll("section")).toHaveLength(6);
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("[data-narrator-card]")).not.toBeNull();
  });

  it("throws a readable error for invalid content", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = { ...sample(), chapters: [] };
    expect(() => render(<Journey content={bad} assets={assets} />)).toThrow(/chapter/i);
  });

  it("applies a class name to its root", () => {
    const { container } = render(<Journey content={sample()} assets={assets} className="mine" />);
    expect(container.firstElementChild?.classList.contains("mine")).toBe(true);
  });

  it("can be told not to draw a map", () => {
    const { container } = render(<Journey content={sample()} assets={assets} renderer="flat" />);
    expect(container.querySelector("canvas")).toBeNull();
  });
});
