import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import type { Beat } from "../../types/beats/beat";
import type { Measure } from "../../types/measure";
import type { NoteMetrics } from "../../types/UI/noteMetrics";
import type { Track } from "../../types/track";
import type { LyricsByMeasure } from "../../types/UI/measureNotationRender";
import type { NormalizedRendererOptions } from "../../types/UI/normalizedRendererOptions";
import { clamp } from "../functions/clamp";
import { resolveNoteMetrics } from "./noteMetrics";
import { measureTextRows } from "./beatTextLayout";
import { annotationLevels } from "./annotationLevels";
import {
  bendArrowHeight,
  bendHeights,
  bendTones,
  isVisibleBend,
} from "./noteEffects/bendHeights";
import { rhythmBaselineOffset, rhythmVoices } from "./rhythm/voiceLanes";

export type MeasureAnnotations = {
  lyricsByMeasure?: LyricsByMeasure;
  labelFontSize?: number;
  markedMeasures?: ReadonlySet<number>;
  rows?: number[][];
};

export function resolveMeasureBottomPadding(
  track: Track,
  config: NormalizedRendererOptions,
  annotations: MeasureAnnotations,
): number {
  const { fontSize } = layoutNoteMetrics(config);
  const labelFontSize =
    annotations.labelFontSize ?? constants.BEAT_TEXT_FONT_SIZE;
  let lowerExtent = 0;
  let upperExtent = constants.MEASURE_INDEX_OFFSET + labelFontSize;

  track.measures.forEach((measure) => {
    const lanes = rhythmVoices(measure);
    measure.voices.forEach((voice, voiceIndex) => {
      voice.beats.forEach((beat) => {
        if (beat.status === "Normal") {
          lowerExtent = Math.max(
            lowerExtent,
            rhythmExtent(beat, lanes.indexOf(voiceIndex), config),
            downwardBendExtent(beat),
          );
        }
      });
    });
  });

  const rows = annotations.rows ?? track.measures.map((_, index) => [index]);
  rows.forEach((row) => {
    const measures = row.flatMap((index) => track.measures[index] ?? []);
    const levels = annotationLevels(measures, fontSize, labelFontSize);
    upperExtent = Math.max(upperExtent, levels.top);
    if (row.some((index) => annotations.markedMeasures?.has(index))) {
      upperExtent = Math.max(
        upperExtent,
        levels.markerOffset + constants.SECTION_MARKER_FONT_SIZE / 2,
      );
    }
  });

  const lyricFontSize =
    annotations.labelFontSize ?? constants.BEAT_TEXT_FONT_SIZE;
  annotations.lyricsByMeasure?.forEach((syllables) => {
    syllables.forEach((syllable) => {
      lowerExtent = Math.max(
        lowerExtent,
        constants.LYRICS_OFFSET +
          syllable.lineIndex * constants.LYRICS_LINE_GAP +
          lyricFontSize / 2,
      );
    });
  });

  return Math.ceil(
    Math.max(
      config.measureBottomPadding,
      lowerExtent + constants.MEASURE_NOTATION_CLEARANCE,
      lowerExtent +
        upperExtent +
        constants.MEASURE_NOTATION_CLEARANCE -
        constants.MEASURE_TOP_PADDING -
        config.rowGap,
    ),
  );
}

export function firstRowExtent(
  row: { measure: Measure; width: number; index: number }[],
  config: NormalizedRendererOptions,
  annotations: MeasureAnnotations,
): number {
  const labelFontSize =
    annotations.labelFontSize ?? constants.BEAT_TEXT_FONT_SIZE;
  const { fontSize } = layoutNoteMetrics(config);
  const measures = row.map(({ measure }) => measure);
  return Math.max(
    0,
    ...row.map(({ measure, width, index }) => {
      const textRows = measureTextRows(measure, width, labelFontSize);
      const levels = annotationLevels(
        measures,
        fontSize,
        labelFontSize,
        textRows,
      );
      return annotations.markedMeasures?.has(index)
        ? levels.markerOffset + constants.SECTION_MARKER_FONT_SIZE / 2
        : levels.top;
    }),
  );
}

function layoutNoteMetrics(config: NormalizedRendererOptions): NoteMetrics {
  return resolveNoteMetrics(
    config.notes,
    clamp(
      config.stringSpacing,
      config.minStringSpacing,
      config.maxStringSpacing,
    ),
  );
}

function rhythmExtent(
  beat: Beat,
  lane: number,
  config: NormalizedRendererOptions,
): number {
  const tuplet =
    beat.duration.tuplet_enters > 1
      ? constants.RHYTHM_TUPLET_BRACKET_OFFSET +
        constants.RHYTHM_TUPLET_FONT_SIZE / 2
      : 0;
  return rhythmBaselineOffset(lane, config.rhythmStemLength) + tuplet;
}

function downwardBendExtent(beat: Beat): number {
  const lowest = Math.min(
    0,
    ...beat.notes.flatMap((note) => {
      const bend = note.effect?.bend;
      return isVisibleBend(bend) ? bendHeights(bendTones(bend)) : [];
    }),
  );
  return lowest < 0 ? bendArrowHeight - lowest : 0;
}
