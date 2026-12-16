import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { ThemeVariables } from "../../../theme/variables";
import type {
  EffectRenderState,
  NoteEffectsRenderRequest,
} from "../../../types/UI/noteEffectsRender";
import { articulationExtent } from "./articulations";
import { bendExtent, isVisibleBend } from "./bendHeights";
import { collectEffectBeats } from "./effectLayout";
import { createEffectGroup } from "./effectSvg";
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
  const extent = Math.max(
    0,
    ...request.notes
      .filter(({ context }) => context.x === x)
      .map(({ context }) => {
        const { bend } = context.note.effect;
        return Math.max(
          articulationExtent(context.beat),
          isVisibleBend(bend) ? bendExtent(bend, context.fontSize) : 0,
        );
      }),
  );
  const raised =
    extent > 0 ? extent + constants.MEASURE_NOTATION_CLEARANCE + halfHeight : 0;
  return (
    request.staffTop - Math.max(constants.NOTE_EFFECT_VIBRATO_OFFSET, raised)
  );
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
