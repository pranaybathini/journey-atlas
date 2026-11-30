import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTerrain } from "./useTerrain";

afterEach(() => vi.unstubAllGlobals());

describe("useTerrain", () => {
  it("is ready with no patches and makes no request when there is no url", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { result } = renderHook(() => useTerrain(undefined));
    expect(result.current).toEqual({ ready: true, patches: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is not ready until the document arrives, then decodes it", async () => {
    const heights = Buffer.from(new Int16Array([0, 1, 2, 3]).buffer).toString("base64");
    const patch = {
      id: "a",
      image: "/a.webp",
      west: 0,
      east: 1,
      south: 0,
      north: 1,
      n: 2,
      heights,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ patches: [patch] }) }),
    );
    const { result } = renderHook(() => useTerrain("/terrain.json"));
    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.patches.map((p) => p.id)).toEqual(["a"]);
  });

  it("falls back to a bare globe on an HTTP error, without reading the body", async () => {
    const json = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404, json }));
    const { result } = renderHook(() => useTerrain("/terrain.json"));
    await waitFor(() => expect(result.current).toEqual({ ready: true, patches: [] }));
    expect(json).not.toHaveBeenCalled();
  });

  it("falls back to a bare globe when the fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { result } = renderHook(() => useTerrain("/terrain.json"));
    await waitFor(() => expect(result.current).toEqual({ ready: true, patches: [] }));
  });
});
