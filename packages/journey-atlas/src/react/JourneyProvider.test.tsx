import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Plane } from "lucide-react";
import { Component, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import sampleJson from "../../test/fixtures/sample.json";
import { compileJourney, ICON_NAMES, type Journey, JourneyContentError } from "../core";
import { cn } from "./cn";
import { resolveIcon } from "./icons";
import { JourneyProvider } from "./JourneyProvider";
import { lazyClient } from "./lazy";
import { useJourney } from "./useJourney";

afterEach(cleanup);

const sample = (): unknown => structuredClone(sampleJson);

class Boundary extends Component<
  { onError: (e: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(e: unknown) {
    this.props.onError(e);
  }
  override render() {
    return this.state.failed ? <p>failed</p> : this.props.children;
  }
}

describe("JourneyProvider", () => {
  it("supplies the same Journey identity across re-renders with stable content", () => {
    const content = sample();
    const seen: Journey[] = [];
    const Probe = () => {
      seen.push(useJourney());
      return null;
    };
    const { rerender } = render(
      <JourneyProvider content={content}>
        <Probe />
      </JourneyProvider>,
    );
    rerender(
      <JourneyProvider content={content}>
        <Probe />
      </JourneyProvider>,
    );
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen).size).toBe(1);
  });

  it("passes an already compiled Journey through untouched", () => {
    const j = compileJourney(sample());
    let got: Journey | undefined;
    const Probe = () => {
      got = useJourney();
      return null;
    };
    render(
      <JourneyProvider content={j}>
        <Probe />
      </JourneyProvider>,
    );
    expect(got).toBe(j);
  });

  it("throws JourneyContentError with readable issues for invalid content", () => {
    const errors: unknown[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <Boundary onError={(e) => errors.push(e)}>
        <JourneyProvider content={{ nope: true }}>
          <p>child</p>
        </JourneyProvider>
      </Boundary>,
    );
    spy.mockRestore();
    expect(screen.getByText("failed")).toBeTruthy();
    const err = errors[0];
    expect(err).toBeInstanceOf(JourneyContentError);
    if (!(err instanceof JourneyContentError)) throw err;
    expect(err.issues.length).toBeGreaterThan(0);
    for (const i of err.issues) {
      expect(typeof i.path).toBe("string");
      expect(i.message.length).toBeGreaterThan(0);
    }
  });
});

describe("useJourney", () => {
  it("throws outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const Probe = () => {
      useJourney();
      return null;
    };
    expect(() => render(<Probe />)).toThrow("useJourney must be used inside <Journey>");
    spy.mockRestore();
  });
});

describe("resolveIcon", () => {
  const Fallback = Plane;
  it("returns the fallback for undefined and a component for a name", () => {
    expect(resolveIcon(undefined, Fallback)).toBe(Fallback);
    expect(resolveIcon("house", Fallback)).toBeTruthy();
    expect(resolveIcon("house", Fallback)).not.toBe(Fallback);
  });
  it("resolves every ICON_NAMES entry to a non-fallback component", () => {
    const Fb = () => null;
    // biome-ignore lint/suspicious/noExplicitAny: sentinel standing in for a LucideIcon
    const fb = Fb as any;
    for (const n of ICON_NAMES) expect(resolveIcon(n, fb), n).not.toBe(fb);
  });
});

describe("cn", () => {
  it("merges tailwind classes", () => {
    expect(cn("p-2", false, "p-4", "text-sm")).toBe("p-4 text-sm");
  });
});

describe("lazyClient", () => {
  const Hello = () => <p>hello lazy</p>;
  it("does not call the loader during server rendering", () => {
    const load = vi.fn(async () => ({ default: Hello }));
    const C = lazyClient(load, <span>wait</span>);
    const html = renderToString(<C />);
    expect(load).not.toHaveBeenCalled();
    expect(html).toContain("wait");
  });
  it("renders the lazy component after mount", async () => {
    const load = vi.fn(async () => ({ default: Hello }));
    const C = lazyClient(load);
    render(<C />);
    await waitFor(() => expect(screen.getByText("hello lazy")).toBeTruthy());
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("forwards props", async () => {
    const C = lazyClient(async () => ({ default: ({ n }: { n: number }) => <i>n={n}</i> }));
    render(<C n={3} />);
    await waitFor(() => expect(screen.getByText("n=3")).toBeTruthy());
  });
});
