import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { BendEffect } from "../../../types/notes/effects/bend";
import type {
  BendLayout,
  NoteEffectsRenderRequest,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import type { Point } from "../../../types/UI/point";
import { noteEdgeX } from "./effectLayout";

// Resolve before drawing any effects so ties and paired releases can
// reuse the same bounds, including across a same-row barline.
export function layoutBends(request: NoteEffectsRenderRequest) {
  for (const entry of request.notes) {
    const bend = entry.context.note.effect?.bend;
    if (bend && bend.kind !== "None") {
      entry.bendLayout = bendSpan(request, entry, bendPitches(bend));
    }
  }
}

const arrowHalfWidth =
  (BravuraNotationGlyphs.BEND_ARROW_UP.width *
    constants.NOTE_EFFECT_BEND_ARROW_SCALE) /
  2;

export const bendLabelOffset =
  BravuraNotationGlyphs.BEND_ARROW_UP.height *
    constants.NOTE_EFFECT_BEND_ARROW_SCALE +
  constants.NOTE_EFFECT_BEND_LABEL_GAP;

function bendSpan(
  request: NoteEffectsRenderRequest,
  entry: PositionedNote,
  pitches: number[],
): BendLayout {
  const { x, y } = entry.context;
  const column = constants.NOTE_EFFECT_BEND_COLUMN_WIDTH;
  let left = noteEdgeX(entry, 1);
  let right = request.measureEndX - constants.MEASURE_CONTENT_PADDING_END;
  const baseY = y - entry.glyphHeight / 2 - constants.NOTE_EFFECT_NOTE_GAP;
  let upperFret: PositionedNote | undefined;
  let above = 0;
  let below = 0;
  for (const note of request.notes) {
    if (
      note.context.x > x &&
      (note.labelVisible !== false || note.context.note.effect?.bend)
    ) {
      right = Math.min(right, noteEdgeX(note, -1));
    }
    if (note.context.x !== x || note === entry) {
      continue;
    }
    // Clear the whole chord and stagger simultaneous bends in staff order.
    left = Math.max(left, noteEdgeX(note, 1));
    if (
      note.labelVisible !== false &&
      note.context.y < y &&
      y - note.context.y < 1.5 * request.stringSpacing
    ) {
      upperFret = note;
    }
    const bend = note.context.note.effect?.bend;
    if (bend && bend.kind !== "None") {
      if (note.context.y < y) {
        above++;
      } else {
        below++;
      }
    }
  }
  const rightX = right - below * column;
  const changes = pitches.length - 1;
  const singleRise = changes === 1 && pitches[1] > pitches[0];
  const padding = singleRise
    ? constants.NOTE_EFFECT_BEND_END_GAP
    : arrowHalfWidth;
  const columnX = Math.min(left + above * column, rightX - arrowHalfWidth);
  const chordRise = upperFret && singleRise && pitches[0] === 0;
  const preferredWidth =
    chordRise && !above
      ? constants.NOTE_EFFECT_BEND_MIN_WIDTH
      : Math.max(
          constants.NOTE_EFFECT_BEND_WIDTH,
          changes * constants.NOTE_EFFECT_BEND_MIN_WIDTH,
        );
  // Keep the label centered whenever possible. In a narrow slot move
  // the label inward before shortening the stroke below its minimum.
  const endX = Math.min(
    columnX + preferredWidth,
    rightX - arrowHalfWidth,
    Math.max(rightX - padding, columnX + constants.NOTE_EFFECT_BEND_MIN_WIDTH),
  );
  // Keep the foot of a lower-string rise beside its own fret, even when
  // its arrow needs a separate column above the chord.
  const startX = chordRise ? Math.min(left, columnX) : columnX;
  const startY = chordRise ? y - constants.NOTE_EFFECT_NOTE_GAP : baseY;
  if (upperFret && chordRise) {
    upperFret.tieStartX = endX;
  }
  return { pitches, startX, endX, rightX, baseY, startY };
}

// Bend points describe playback time. Engrave the pitch changes, keeping
// reversals and stepped bends but spending no horizontal space on holds.
function bendPitches(bend: BendEffect): number[] {
  const unit = bend.semitone_length || 1;
  if (!bend.points.length) {
    const peak = (bend.max_value || bend.value || 1) / unit;
    switch (bend.kind) {
      case "Prebend":
        return [peak];
      case "PrebendRelease":
      case "ReleaseDown":
      case "ReleaseUp":
        return [peak, 0];
      case "BendRelease":
        return [0, peak, 0];
      case "BendReleaseBend":
        return [0, peak, 0, peak];
      default:
        return [0, peak];
    }
  }

  const pitches = [bend.points[0].value / unit];
  let direction = 0;
  for (const point of bend.points.slice(1)) {
    const pitch = point.value / unit;
    const delta = pitch - pitches[pitches.length - 1];
    if (Math.abs(delta) < constants.NOTE_EFFECT_BEND_POINT_EPSILON) {
      direction = 0;
      continue;
    }
    if (direction === Math.sign(delta)) {
      pitches.pop();
    }
    pitches.push(pitch);
    direction = Math.sign(delta);
  }
  return pitches;
}

export type BendStroke = { start: Point; end: Point };

export function bendStrokes(
  { pitches, startX, endX, baseY, startY }: BendLayout,
  maxPitch: number,
  startsBent: boolean,
): BendStroke[] {
  const strokes: BendStroke[] = [];
  const y = (pitch: number) =>
    baseY - (pitch / maxPitch) * constants.NOTE_EFFECT_BEND_HEIGHT;
  const prebend = !startsBent && pitches[0] !== 0;
  if (prebend) {
    strokes.push({
      start: { x: startX, y: baseY },
      end: { x: startX, y: y(pitches[0]) },
    });
  }

  const count = pitches.length - 1;
  if (!count) {
    return strokes;
  }
  const width = endX - startX;
  const gap = Math.min(
    arrowHalfWidth + constants.NOTE_EFFECT_NOTE_GAP,
    width / (3 * count),
  );
  const arm = (width - gap * (prebend ? count : count - 1)) / count;
  let x = startX;
  for (let i = 1; i <= count; i++) {
    if (strokes.length) {
      x += gap;
    }
    strokes.push({
      start: { x, y: i === 1 && pitches[0] === 0 ? startY : y(pitches[i - 1]) },
      end: { x: x + arm, y: y(pitches[i]) },
    });
    x += arm;
  }
  return strokes;
}
