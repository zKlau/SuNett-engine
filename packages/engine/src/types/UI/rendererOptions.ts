import type { TabNoteOptions } from "./tabNoteOptions";
import type { CursorOptions } from "./cursorOptions";
import type { ThemeLike } from "../../theme/resolveTheme";
import type { SelectionSource } from "../selection";
import type { LayoutMode, ScrollOptions } from "./scrollOptions";

/**
 * Construction-time configuration for `TabsRenderer`. The `theme` here is the
 * renderer's initial theme; `setTheme` mutates it and a per-call `theme` on
 * `generateMeasures` replaces it.
 */
export type TabsRendererConfig = {
  theme?: ThemeLike;
  /** Supplies the selections drawn as overlay regions on each render. */
  selections?: SelectionSource;
  /** Customises the playback cursor's artwork and CSS class. */
  cursor?: CursorOptions;
};

export type TabRendererOptions = {
  target?: string | SVGSVGElement;
  /**
   * A built-in preset name, a {@link ThemeInput}, or a `Theme` from
   * `defineTheme`. Replaces the renderer's current theme for this render and
   * subsequent re-renders; applied as CSS variables scoped to the target `<svg>`.
   */
  theme?: ThemeLike;
  trackIndex?: number;
  /**
   * `"page"` (default) draws rows that fill the width. `"scroll"` draws one line
   * whose notes are spaced by time and move past a fixed playhead. Selections,
   * the cursor artwork and note pointer hooks are not available in `"scroll"`.
   */
  layout?: LayoutMode;
  /** Settings for the `"scroll"` layout. */
  scroll?: ScrollOptions;
  measuresPerRow?: number;
  /** Wrap an oversized measure at beat boundaries when it exceeds a row. */
  wrapMeasures?: boolean;
  minMeasureWidth?: number;
  defaultMeasureWidth?: number;
  maxMeasureWidth?: number;
  minStringSpacing?: number;
  stringSpacing?: number;
  maxStringSpacing?: number;
  invertStrings?: boolean;
  showTuning?: boolean;
  hideEmptyMeasures?: boolean;
  measureGap?: number;
  rowGap?: number;
  /** Preferred space below the staff; notation clearance can increase it. */
  measureBottomPadding?: number;
  /** Distance from the bottom string to the rhythm beam baseline, in pixels. */
  rhythmStemLength?: number;
  paddingX?: number;
  paddingY?: number;
  /**
   * Renders only the measures near the viewport, adding and removing them as the
   * tab scrolls, so a long song no longer materialises every measure at once.
   * Defaults to `true`; set `false` to draw the whole song up front.
   */
  virtualize?: boolean;
  /** Extra rows kept rendered beyond each viewport edge. Default `3`. */
  overscanRows?: number;
  /**
   * The element (or `window`) whose scrolling drives virtualization. Defaults to
   * the nearest scrollable ancestor of the target `<svg>`, falling back to
   * `window` - pass this when a framework wrapper owns the scroll container.
   */
  scrollContainer?: HTMLElement | Window;
  notes?: TabNoteOptions;
};
