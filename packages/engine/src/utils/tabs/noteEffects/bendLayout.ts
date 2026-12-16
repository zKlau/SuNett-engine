import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type {
  BendLayout,
  NoteEffectsRenderRequest,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import type { Point } from "../../../types/UI/point";
import {
  bendArrowHeight,
  bendHeights,
  bendTones,
  isVisibleBend,
} from "./bendHeights";
import { noteEdgeX } from "./effectLayout";

const arrowHalfWidth =
  (BravuraNotationGlyphs.BEND_ARROW_UP.width *
    constants.NOTE_EFFECT_BEND_ARROW_SCALE) /
  2;

export type BendStroke = { start: Point; end: Point };

export function layoutBends(request: NoteEffectsRenderRequest) {
  for (const entry of request.notes) {
    const bend = entry.context.note.effect?.bend;
    if (isVisibleBend(bend)) {
      entry.bendLayout = bendSpan(request, entry, bendHeights(bendTones(bend)));
    }
  }
}

export function bendStrokes(
  layout: BendLayout,
  startsBent: boolean,
): BendStroke[] {
  const { heights, startX, endX, noteX, noteY } = layout;
  const strokes: BendStroke[] = [];
  const prebend = !startsBent && heights[0] !== 0;
  if (prebend) {
    strokes.push({
      start: { x: startX, y: noteY },
      end: { x: startX, y: bendY(layout, heights[0]) },
    });
  }

  const count = heights.length - 1;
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
    const fromNote = i === 1 && heights[0] === 0;
    strokes.push({
      start: fromNote
        ? { x: noteX, y: noteY }
        : { x, y: bendY(layout, heights[i - 1]) },
      end: { x: x + arm, y: bendY(layout, heights[i]) },
    });
    x += arm;
  }
  return strokes;
}

function bendSpan(
  request: NoteEffectsRenderRequest,
  entry: PositionedNote,
  heights: number[],
): BendLayout {
  const { x, y } = entry.context;
  const column = constants.NOTE_EFFECT_BEND_COLUMN_WIDTH;
  const startGap = constants.NOTE_EFFECT_BEND_START_GAP;
  const noteX = noteEdgeX(entry, 1, startGap);
  let left = noteX;
  let right = request.measureEndX - constants.MEASURE_CONTENT_PADDING_END;
  let above = 0;
  let below = 0;
  for (const note of request.notes) {
    const bends = isVisibleBend(note.context.note.effect?.bend);
    if (note.context.x > x && (note.labelVisible !== false || bends)) {
      right = Math.min(right, noteEdgeX(note, -1));
    }
    if (note.context.x !== x || note === entry) {
      continue;
    }
    left = Math.max(left, noteEdgeX(note, 1, startGap));
    if (bends) {
      if (note.context.y < y) {
        above++;
      } else {
        below++;
      }
    }
  }

  const rightX = right - below * column;
  const startX = Math.min(left + above * column, rightX - arrowHalfWidth);
  const changes = Math.max(1, heights.length - 1);
  const preferredWidth =
    changes === 1
      ? constants.NOTE_EFFECT_BEND_MIN_WIDTH
      : constants.NOTE_EFFECT_BEND_WIDTH;
  return {
    heights,
    startX,
    endX: Math.max(
      startX,
      Math.min(startX + preferredWidth, rightX - arrowHalfWidth),
    ),
    rightX,
    noteX: Math.min(noteX, startX),
    noteY: y,
    staffTop: request.staffTop,
  };
}

function bendY({ noteY, staffTop }: BendLayout, height: number): number {
  if (height > 0) {
    return staffTop - height;
  }
  return height < 0 ? noteY - height : staffTop - bendArrowHeight;
}
