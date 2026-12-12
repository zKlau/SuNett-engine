import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { BendEffect } from "../../../types/notes/effects/bend";
import type {
  EffectRenderState,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import type { Point } from "../../../types/UI/point";
import { bendLabelOffset, bendStrokes, type BendStroke } from "./bendLayout";
import {
  createEffectGroup,
  createEffectText,
  createTaperedEffectPath,
  effectFontSize,
} from "./effectSvg";
import { createNotationGlyph } from "./notationGlyphRenderer";

export function renderBend(
  state: EffectRenderState,
  bendOrigin?: PositionedNote,
) {
  const { entry } = state;
  const source = bendOrigin ?? entry;
  const bend = source.context.note.effect.bend;
  const span = source.bendLayout;
  if (!bend || !span || entry.deferBend) {
    return;
  }

  const release = bendOrigin ? entry.bendLayout : undefined;
  const startsBent = source.context.note.kind === "Tie";
  const maxPitch = Math.max(
    1 / Math.abs(bend.semitone_length || 1),
    ...span.pitches.map(Math.abs),
    ...(release?.pitches ?? []).map(Math.abs),
  );
  const strokes = bendStrokes(span, maxPitch, startsBent);
  if (release) {
    strokes.push(...bendStrokes(release, maxPitch, true));
  }
  if (!strokes.length) {
    return;
  }

  const group = createEffectGroup(state, "bend");
  const path = createTaperedEffectPath(strokes.map(bendPath).join(" "));
  const arrows = strokes.map(({ start, end }) =>
    createBendArrow(end, end.y < start.y),
  );
  group.setAttribute("data-bend-kind", release ? "BendRelease" : bend.kind);
  group.setAttribute("data-bend-value", String(bend.value));
  group.append(path, ...arrows);
  if (!startsBent || strokes.some(({ start, end }) => end.y < start.y)) {
    const labelPoint = strokes
      .map((stroke) => stroke.end)
      .reduce((highest, point) => {
        return point.y < highest.y ? point : highest;
      });
    const label = bendLabel(bend);
    const labelHalfWidth =
      (label.length *
        effectFontSize(entry.context.fontSize) *
        constants.NOTE_GLYPH_WIDTH_RATIO) /
      2;
    group.append(
      createEffectText(
        state,
        label,
        Math.min(labelPoint.x, span.rightX - labelHalfWidth),
        labelPoint.y - bendLabelOffset,
      ),
    );
  }
  state.parent.append(group);
}

function bendPath({ start, end }: BendStroke): string {
  const move = `M ${start.x} ${start.y}`;
  if (end.x === start.x) {
    return `${move} L ${end.x} ${end.y}`;
  }

  // Offset each control perpendicular to its tangent. Close each rise
  // or release separately so holds and arrow positions stay exact.
  const ratio = constants.NOTE_EFFECT_BEND_CURVE_CONTROL_RATIO;
  const controlX = start.x + (end.x - start.x) * ratio;
  const controlY = end.y + (start.y - end.y) * ratio;
  const taper = constants.NOTE_EFFECT_CURVE_TAPER;
  const dx = Math.sign(start.y - end.y) * taper;
  return [
    move,
    `C ${controlX} ${start.y + taper} ${end.x + dx} ${controlY} ${end.x} ${end.y}`,
    `C ${end.x - dx} ${controlY} ${controlX} ${start.y - taper} ${start.x} ${start.y} Z`,
  ].join(" ");
}

function createBendArrow(end: Point, pointsUp: boolean): SVGPathElement {
  const glyph = pointsUp
    ? BravuraNotationGlyphs.BEND_ARROW_UP
    : BravuraNotationGlyphs.BEND_ARROW_DOWN;
  const scale = constants.NOTE_EFFECT_BEND_ARROW_SCALE;
  const height = glyph.height * scale;
  return createNotationGlyph(
    glyph,
    end.x,
    end.y + (pointsUp ? -height / 2 : height / 2),
    scale,
  );
}

function bendLabel(bend: BendEffect): string {
  const peak = Math.max(
    0,
    ...bend.points.map((point) => Math.abs(point.value)),
  );
  const tones =
    peak > 0
      ? peak / (4 * (bend.semitone_length || 1))
      : Math.abs(bend.value) / 100;
  if (Math.abs(tones - 0.25) < 0.01) {
    return "1/4";
  }
  if (Math.abs(tones - 0.5) < 0.01) {
    return "1/2";
  }
  if (Math.abs(tones - 1) < 0.01) {
    return "full";
  }
  if (tones > 0) {
    return `${Number(tones.toFixed(2))}`;
  }
  return "B";
}
