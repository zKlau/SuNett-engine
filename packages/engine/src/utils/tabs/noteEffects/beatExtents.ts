import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Beat } from "../../../types/beats/beat";
import { articulationExtent } from "./articulations";
import { bendExtent, isVisibleBend } from "./bendHeights";

const vibratoHeight =
  BravuraNotationGlyphs.GUITAR_SHAKE.height *
  constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE;

export function beatExtent(beat: Beat, noteFontSize: number): number {
  return beat.notes.some((note) => note.effect?.vibrato)
    ? vibratoOffset([beat], noteFontSize) + vibratoHeight / 2
    : symbolExtent(beat, noteFontSize);
}

export function vibratoOffset(beats: Beat[], noteFontSize: number): number {
  const extent = Math.max(
    0,
    ...beats.map((beat) => symbolExtent(beat, noteFontSize)),
  );
  const raised =
    extent > 0
      ? extent + constants.MEASURE_NOTATION_CLEARANCE + vibratoHeight / 2
      : 0;
  return Math.max(constants.NOTE_EFFECT_VIBRATO_OFFSET, raised);
}

function symbolExtent(beat: Beat, noteFontSize: number): number {
  return Math.max(
    articulationExtent(beat),
    ...beat.notes.map(({ effect }) =>
      isVisibleBend(effect?.bend) ? bendExtent(effect.bend, noteFontSize) : 0,
    ),
  );
}
