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
  /** Credit line for the imagery, shown in a corner when given. */
  attribution?: string;
};
