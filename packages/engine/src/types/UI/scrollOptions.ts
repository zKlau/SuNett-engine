/** How a tab is laid out: rows on a page, or one line moving past a playhead. */
export const LayoutMode = {
  Page: "page",
  Scroll: "scroll",
} as const;

export type LayoutMode = (typeof LayoutMode)[keyof typeof LayoutMode];

/** Configures the `"scroll"` layout. Every field is optional. */
export type ScrollOptions = {
  /** Where the fixed playhead sits, as a share of the width. Default `0.24`. */
  playheadRatio?: number;
  /**
   * How many pixels one second of the song takes. Defaults to `"auto"`, which
   * picks one speed per track so that close notes fit where possible.
   */
  pixelsPerSecond?: number | "auto";
};

export type NormalizedScrollOptions = {
  playheadRatio: number;
  pixelsPerSecond?: number;
};

export type Transport = {
  positionMs: number;
  playing: boolean;
  rate: number;
};
