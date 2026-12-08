/** Where the globe finds its imagery. Only `earthTexture` is required. */
export type Assets = {
  /** Equirectangular earth texture (URL). */
  earthTexture: string;
  /**
   * A sharper version of the earth texture (8192 pixels wide), used instead on large screens whose
   * graphics chip can hold it. Phones keep `earthTexture`.
   */
  earthTextureLarge?: string;
  /** URL of a JSON document `{ patches: PatchData[] }`. Terrain is skipped, with no fetch, when absent. */
  terrain?: string;
  /**
   * Map-tile URL template with `{z}`, `{x}` and `{y}` (Web Mercator, 256 px). When given, sharp
   * imagery for the whole planet streams in as the camera moves, and the tiles around each chapter
   * are fetched as the page opens. It replaces `terrain`. Use `EOX_SENTINEL_TILES` for the free
   * Sentinel-2 cloudless 2016 layer (CC BY 4.0, credit required).
   */
  tiles?: string;
  /** Credit line for the imagery, shown in a corner when given. */
  attribution?: string;
  /**
   * Set `false` to hide the credit line on the globe. Only do this when you credit the imagery
   * somewhere else on your page: Sentinel-2 cloudless by EOX (CC BY 4.0) requires a visible credit.
   * Default `true`.
   */
  showAttribution?: boolean;
};

/** Sentinel-2 cloudless 2016 by EOX, as a `tiles` template. CC BY 4.0: show the credit with `attribution`. */
export const EOX_SENTINEL_TILES =
  "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg";
