import { ScrollLayoutConstants } from "../../../constants/scrollLayoutConstants";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Track } from "../../../types/track";
import type { MeasureContext } from "../../../types/UI/measureContext";
import type { NormalizedRendererOptions } from "../../../types/UI/normalizedRendererOptions";
import type { TabLayout } from "../../../types/UI/tabLayout";
import type { TimeAnchorResolver } from "../../../playback/measureTimeMap";
import { clamp } from "../../functions/clamp";
import type { SongTimeline } from "../../timing/measureTimeline";
import type { MeasureAnnotations } from "../measureVerticalLayout";
import {
  firstRowExtent,
  resolveMeasureBottomPadding,
} from "../measureVerticalLayout";
import { resolveNoteMetrics } from "../noteMetrics";
import { notationDrop } from "./notationDrop";

export type ScrollLayoutInput = {
  track: Track;
  config: NormalizedRendererOptions;
  annotations: MeasureAnnotations;
  measures: readonly MeasureContext[];
  timeline: SongTimeline;
  pixelsPerSecond: number;
};

export function calculateScrollLayout(input: ScrollLayoutInput): TabLayout {
  const { track, annotations, measures, timeline } = input;
  const config = { ...input.config, rowGap: 0 };
  const stringSpacing = clamp(
    config.stringSpacing,
    config.minStringSpacing,
    config.maxStringSpacing,
  );
  const stringCount = track.percussion_track
    ? constants.PERCUSSION_LINE_COUNT
    : track.strings.length || constants.DEFAULT_STRING_COUNT;
  const timeLead =
    resolveNoteMetrics(config.notes, stringSpacing).backgroundHeight / 2 +
    ScrollLayoutConstants.BARLINE_GAP;
  const bars = measures.map(({ measure, index }) => {
    const { startMs, durationMs } = timeline.measures[index];
    return {
      measure,
      index,
      x: (startMs / 1000) * input.pixelsPerSecond - timeLead,
      width: (durationMs / 1000) * input.pixelsPerSecond,
    };
  });
  const bottomPadding =
    resolveMeasureBottomPadding(track, config, annotations) +
    notationDrop(timeLead);
  const tallestBar = bars.reduce(
    (tallest, bar) =>
      Math.max(tallest, firstRowExtent([bar], config, annotations)),
    0,
  );
  const paddingY = Math.max(
    config.paddingY,
    Math.ceil(tallestBar - constants.MEASURE_TOP_PADDING),
  );
  const measureHeight =
    constants.MEASURE_TOP_PADDING +
    stringSpacing * (stringCount - 1) +
    bottomPadding;
  const lastBar = bars[bars.length - 1];

  return {
    measureLayouts: bars.map(({ index, x, width }, measurePosition) => ({
      x,
      y: paddingY,
      width,
      row: 0,
      measurePosition,
      measureIndex: index,
    })),
    stringSpacing,
    stringCount,
    measureHeight,
    bottomPadding,
    rowHeight: measureHeight,
    contentWidth: lastBar ? lastBar.x + lastBar.width : 0,
    measureGap: 0,
    paddingX: 0,
    paddingY,
    rowCount: 1,
    tuningGutter: 0,
    timeLead,
  };
}

export function createScrollAnchors(
  layout: TabLayout,
  timeline: SongTimeline,
): TimeAnchorResolver {
  const timeLead = layout.timeLead ?? 0;
  return (position) => {
    const bar = layout.measureLayouts[position];
    const timing = timeline.measures[position];
    if (!bar || !timing) {
      return undefined;
    }
    return [
      { ms: timing.startMs, x: bar.x + timeLead },
      { ms: timing.endMs, x: bar.x + bar.width + timeLead },
    ];
  };
}
