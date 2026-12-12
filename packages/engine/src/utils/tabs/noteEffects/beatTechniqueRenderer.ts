import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { ThemeVariables, themeVar } from "../../../theme/variables";
import type {
  EffectRenderState,
  NoteEffectsRenderRequest,
} from "../../../types/UI/noteEffectsRender";
import { bendLabelOffset } from "./bendLayout";
import { collectEffectBeats } from "./effectLayout";
import { createEffectGroup, effectFontSize } from "./effectSvg";
import { createSvgElement } from "../svg";
import { createNotationGlyph } from "./notationGlyphRenderer";

export function renderBeatVibrato(request: NoteEffectsRenderRequest) {
  collectEffectBeats(request.notes).forEach((beat) => {
    const affectedNotes = beat.notes.filter(({ context }) => {
      return context.note.effect.vibrato;
    });
    if (affectedNotes.length === 0) {
      return;
    }

    const startX = Math.min(
      ...affectedNotes.map((note) => {
        return note.context.x - note.glyphWidth / 2;
      }),
    );
    const endX = beat.x + beat.width / 2 - constants.NOTE_EFFECT_NOTE_GAP;
    if (endX <= startX) {
      return;
    }

    const y = vibratoY(request, beat.x);
    const state: EffectRenderState = {
      parent: request.parent,
      entry: affectedNotes[0],
      classPrefix: request.classPrefix,
    };
    const group = createEffectGroup(state, "vibrato");
    appendGuitarShake(group, startX, endX, y);
    request.parent.append(group);
  });
}

function vibratoY(request: NoteEffectsRenderRequest, x: number): number {
  const halfHeight =
    (BravuraNotationGlyphs.GUITAR_SHAKE.height *
      constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE) /
    2;
  const clearance = constants.MEASURE_NOTATION_CLEARANCE + halfHeight;
  let y = request.staffTop - constants.NOTE_EFFECT_VIBRATO_OFFSET;
  // Use the layout even when the bend is drawn on a later beat or has
  // no text. A tied release still needs clearance above its starting pitch.
  for (const { context, bendLayout } of request.notes) {
    if (context.x !== x) {
      continue;
    }
    if (context.note.effect.staccato) {
      const top =
        request.staffTop -
        constants.NOTE_EFFECT_STACCATO_OFFSET -
        constants.NOTE_EFFECT_DOT_RADIUS;
      y = Math.min(y, top - clearance);
    }
    if (!bendLayout) {
      continue;
    }
    const { pitches, baseY } = bendLayout;
    const tie = context.note.kind === "Tie";
    if (pitches.length === 1 && (tie || pitches[0] === 0)) {
      continue;
    }
    const hasLabel =
      !tie || pitches.some((pitch, i) => i > 0 && pitch > pitches[i - 1]);
    const top =
      baseY -
      constants.NOTE_EFFECT_BEND_HEIGHT -
      (hasLabel
        ? bendLabelOffset + effectFontSize(context.fontSize) / 2
        : constants.NOTE_EFFECT_CURVE_TIP_WIDTH / 2);
    y = Math.min(y, top - clearance);
  }
  return y;
}

function appendGuitarShake(
  parent: SVGGElement,
  startX: number,
  endX: number,
  y: number,
) {
  const glyph = BravuraNotationGlyphs.GUITAR_SHAKE;
  const availableWidth = endX - startX;
  const scale = Math.min(
    constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE,
    availableWidth / glyph.width,
  );
  const segmentWidth = glyph.width * scale;
  const count = Math.max(1, Math.floor(availableWidth / segmentWidth));
  const renderedWidth = count * segmentWidth;
  const offset = (availableWidth - renderedWidth) / 2;

  for (let index = 0; index < count; index += 1) {
    parent.append(
      createNotationGlyph(
        glyph,
        startX + offset + segmentWidth * (index + 0.5),
        y,
        scale,
        ThemeVariables.COLOR_MUTED,
      ),
    );
  }
}

export function renderBeatStaccato(request: NoteEffectsRenderRequest) {
  collectEffectBeats(request.notes).forEach((beat) => {
    if (!beat.notes.some(({ context }) => context.note.effect.staccato)) {
      return;
    }

    const state: EffectRenderState = {
      parent: request.parent,
      entry: beat.notes[0],
      classPrefix: request.classPrefix,
    };
    const group = createEffectGroup(state, "staccato");
    const circle = createSvgElement("circle");
    circle.setAttribute("cx", `${beat.x}`);
    circle.setAttribute(
      "cy",
      `${request.staffTop - constants.NOTE_EFFECT_STACCATO_OFFSET}`,
    );
    circle.setAttribute("r", `${constants.NOTE_EFFECT_DOT_RADIUS}`);
    circle.setAttribute("fill", themeVar(ThemeVariables.COLOR_MUTED));
    circle.setAttribute("stroke", "none");
    group.append(circle);
    request.parent.append(group);
  });
}
