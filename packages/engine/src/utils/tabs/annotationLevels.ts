import { BravuraNotationGlyphs } from "../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import type { Beat } from "../../types/beats/beat";
import type { Measure } from "../../types/measure";
import type { SpanRenderConfig } from "../../types/UI/noteEffectsRender";
import { articulationExtent } from "./noteEffects/articulations";
import { bendExtent, isVisibleBend } from "./noteEffects/bendHeights";
import { TechniqueSpans } from "./noteEffects/techniqueSpans";

export type AnnotationLevels = {
  spans: SpanRenderConfig[];
  spanOffset: number;
  textOffset: number;
  markerOffset: number;
  top: number;
};

const vibratoHeight =
  BravuraNotationGlyphs.GUITAR_SHAKE.height *
  constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE;

export function annotationLevels(
  measures: readonly Measure[],
  noteFontSize: number,
  labelFontSize: number = constants.BEAT_TEXT_FONT_SIZE,
  textRows = 1,
): AnnotationLevels {
  const writtenBeats = measures.flatMap((measure) =>
    measure.voices.flatMap((voice) => voice.beats),
  );
  const beats = writtenBeats.filter((beat) => beat.status === "Normal");
  const notes = beats.flatMap((beat) => beat.notes);
  const gap = constants.ANNOTATION_GAP;

  const staffExtent = Math.max(
    constants.MEASURE_INDEX_OFFSET + labelFontSize,
    ...beats.map((beat) => beatExtent(beat, noteFontSize)),
  );
  const spans = TechniqueSpans.filter(({ active }) => notes.some(active));
  const spanOffset = Math.max(
    constants.NOTE_EFFECT_SPAN_OFFSET,
    staffExtent + gap,
  );
  const spanExtent =
    spans.length > 0
      ? spanOffset + (spans.length - 1) * constants.NOTE_EFFECT_SPAN_LANE_HEIGHT
      : staffExtent;

  const textOffset = Math.max(constants.BEAT_TEXT_OFFSET, spanExtent + gap);
  const hasText = writtenBeats.some((beat) => beat.text?.trim());
  const extraTextHeight =
    Math.max(0, textRows - 1) *
    labelFontSize *
    constants.BEAT_TEXT_LINE_HEIGHT_RATIO;
  const textExtent = hasText ? textOffset + extraTextHeight : spanExtent;
  return {
    spans,
    spanOffset,
    textOffset,
    markerOffset: textExtent + gap + constants.SECTION_MARKER_FONT_SIZE / 2,
    top:
      textExtent === staffExtent ? staffExtent : textExtent + labelFontSize / 2,
  };
}

function beatExtent(beat: Beat, noteFontSize: number): number {
  const extent = Math.max(
    articulationExtent(beat),
    ...beat.notes.map((note) => {
      const bend = note.effect?.bend;
      return isVisibleBend(bend) ? bendExtent(bend, noteFontSize) : 0;
    }),
  );
  if (!beat.notes.some((note) => note.effect?.vibrato)) {
    return extent;
  }
  return Math.max(
    constants.NOTE_EFFECT_VIBRATO_OFFSET + vibratoHeight / 2,
    extent + constants.MEASURE_NOTATION_CLEARANCE + vibratoHeight,
  );
}
