import { useEffect, useState } from "react";
import { type Patch, type PatchData, decodePatches } from "./terrain";

export type TerrainState = { ready: boolean; patches: Patch[] };

const NONE: TerrainState = { ready: true, patches: [] };
const LOADING: TerrainState = { ready: false, patches: [] };

/**
 * Fetches and decodes terrain from `url`. With no `url` terrain is simply absent: ready at once,
 * no patches, no request. A failed fetch or a malformed document also leaves the globe bare.
 */
export function useTerrain(url: string | undefined): TerrainState {
  const [state, setState] = useState<{ url: string; value: TerrainState } | null>(null);
  useEffect(() => {
    if (url === undefined) return;
    let live = true;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`terrain request failed: ${r.status}`);
        return r.json() as Promise<{ patches: PatchData[] }>;
      })
      .then((doc) => {
        if (live) setState({ url, value: { ready: true, patches: decodePatches(doc.patches) } });
      })
      .catch(() => {
        if (live) setState({ url, value: NONE });
      });
    return () => {
      live = false;
    };
  }, [url]);
  if (url === undefined) return NONE;
  return state?.url === url ? state.value : LOADING;
}
