import { cleanup, render } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { JourneyProvider } from "../JourneyProvider";
import { StoryText } from "./StoryText";

afterEach(cleanup);

const sample = () => structuredClone(sampleJson);

function mount(content: unknown) {
  const ref = createRef<HTMLDivElement>();
  const view = render(
    <JourneyProvider content={content}>
      <StoryText listRef={ref} />
    </JourneyProvider>,
  );
  return { ...view, ref };
}

describe("StoryText", () => {
  it("renders one section per chapter with its exact title and every line", () => {
    const { container } = mount(sample());
    const sections = container.querySelectorAll("section");
    expect(sections).toHaveLength(6);
    const second = sections[1];
    expect(second?.querySelector("h2")?.textContent).toBe("Growing up");
    expect(second?.textContent).toContain("Tiled streets and trams.");
  });

  it("puts the profile title in a single h1", () => {
    const { container } = mount(sample());
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(h1[0]?.textContent).toBe("Mara's Journey");
  });

  it("lists distance, when, where and tools when present", () => {
    const { container } = mount(sample());
    const text = container.querySelectorAll("section")[2]?.textContent ?? "";
    expect(text).toContain("2008");
    expect(text).toContain("Marrakesh");
    expect(text).toContain("2,000 km");
    expect(text).toContain("Tools: notebook.");
  });

  it("renders sparse content: one line, no tools, no distance", () => {
    const { container } = mount(sample());
    const text = container.querySelectorAll("section")[1]?.textContent ?? "";
    expect(text).not.toContain("Tools");
    expect(text).toContain("Tiled streets and trams.");
  });

  it("shows hostile strings as plain text", () => {
    const doc = sample() as { chapters: { title: string; lines: string[] }[] };
    const first = doc.chapters[0];
    if (!first) throw new Error("fixture changed");
    first.title = "<script>alert(1)</script>";
    first.lines = ['<img src=x onerror="alert(1)">'];
    const { container } = mount(doc);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("h2")?.textContent).toBe("<script>alert(1)</script>");
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it("attaches the list ref to the element whose children are the chapters", () => {
    const { ref } = mount(sample());
    expect(ref.current?.children).toHaveLength(6);
  });
});
