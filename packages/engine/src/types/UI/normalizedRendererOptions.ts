import type { NoteRenderConfig } from "./notesRender";
import type { LayoutMode, NormalizedScrollOptions } from "./scrollOptions";

export type NormalizedRendererOptions = {
  trackIndex: number;
  layout: LayoutMode;
  scroll: NormalizedScrollOptions;
  measuresPerRow?: number;
  wrapMeasures: boolean;
  minMeasureWidth: number;
  defaultMeasureWidth: number;
  maxMeasureWidth: number;
  minStringSpacing: number;
  stringSpacing: number;
  maxStringSpacing: number;
  invertStrings: boolean;
  showTuning: boolean;
  hideEmptyMeasures: boolean;
  measureGap: number;
  rowGap: number;
  measureBottomPadding: number;
  rhythmStemLength: number;
  paddingX: number;
  paddingY: number;
  virtualize: boolean;
  overscanRows: number;
  scrollContainer?: Element | Window;
  notes: NoteRenderConfig;
};
