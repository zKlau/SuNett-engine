import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type {
  EffectRenderState,
  NoteEffectsRenderRequest,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import { noteEdgeX } from "./effectLayout";
import { createEffectGroup, createSlurPath } from "./effectSvg";

const TIE_RADIUS =
  (constants.NOTE_EFFECT_CURVE_TIP_WIDTH + constants.NOTE_EFFECT_CURVE_TAPER) /
  2;

export function renderTie(
  state: EffectRenderState,
  previous: PositionedNote | undefined,
  request: NoteEffectsRenderRequest,
) {
  if (state.entry.context.note.kind === "Tie") {
    drawTie(state, request, previous, state.entry);
  }
}

export function renderOutgoingRowTies(request: NoteEffectsRenderRequest) {
  if (!request.nextRowMeasure) {
    return;
  }

  request.notes.forEach((entry) => {
    const { context } = entry;
    const nextNote = request.nextRowMeasure?.voices[
      context.voiceIndex
    ]?.beats[0]?.notes.find((note) => {
      return note.kind === "Tie" && note.string === context.note.string;
    });
    const laterNote = request.notes.some((candidate) => {
      return (
        candidate.context.voiceIndex === context.voiceIndex &&
        candidate.context.note.string === context.note.string &&
        candidate.context.beatIndex > context.beatIndex
      );
    });
    if (!nextNote || laterNote) {
      return;
    }

    drawTie(
      { parent: request.parent, entry, classPrefix: request.classPrefix },
      request,
      entry,
      undefined,
    );
  });
}

function drawTie(
  state: EffectRenderState,
  request: NoteEffectsRenderRequest,
  source: PositionedNote | undefined,
  target: PositionedNote | undefined,
) {
  // A hidden continuation joins the next arc at the beat itself. Only
  // visible labels need a gap, reduced for short spans at row boundaries.
  const left = source ? noteEdgeX(source, 1, 0) : request.measureStartX;
  const right = target ? noteEdgeX(target, -1, 0) : request.measureEndX;
  const gap = Math.min(constants.NOTE_EFFECT_NOTE_GAP, (right - left) / 4);
  const edge = left + (source && source.labelVisible !== false ? gap : 0);
  const end = right - (target && target.labelVisible !== false ? gap : 0);
  const start = Math.max(edge, Math.min(source?.tieStartX ?? edge, end - gap));
  if (end <= start) {
    return;
  }

  // Keep the attachment height constant across hidden joins, even when
  // only one of the two arcs needs to flatten around another voice.
  const { stringSpacing } = request;
  const offset = Math.min(
    stringSpacing / 2,
    Math.max(
      TIE_RADIUS,
      stringSpacing - state.entry.glyphHeight / 2 - 2 * TIE_RADIUS,
    ),
  );
  const y = state.entry.context.y + offset;
  const height = tieCurveHeight(request, y, start, end);
  const group = createEffectGroup(state, "tie");
  group.setAttribute("data-placement", "below");
  group.append(createSlurPath({ x: start, y }, { x: end, y }, y + height));
  // A continuation without a printed fret touches the previous arc, even
  // when the next beat belongs to another measure on this row.
  const layer = source?.tieLayer ?? state.parent;
  layer.append(group);
  if (target?.labelVisible === false) {
    target.tieLayer = layer;
  }
}

function tieCurveHeight(
  request: NoteEffectsRenderRequest,
  y: number,
  start: number,
  end: number,
): number {
  // A wider fret below either endpoint or a note in another voice can
  // extend into the span, even when both endpoint labels are clear.
  const width = end - start;
  let depth = request.stringSpacing / 2 - TIE_RADIUS;
  function limitDepth(note: PositionedNote) {
    if (
      note.labelVisible !== false &&
      note.context.y > y &&
      noteEdgeX(note, 1, TIE_RADIUS) > start &&
      noteEdgeX(note, -1, TIE_RADIUS) < end
    ) {
      depth = Math.min(
        depth,
        note.context.y - y - note.glyphHeight / 2 - TIE_RADIUS,
      );
    }
  }
  request.previousNotes?.forEach(limitDepth);
  request.notes.forEach(limitDepth);

  // With level endpoints the quadratic peaks halfway to its control point.
  return Math.min(
    width / 2,
    Math.max(TIE_RADIUS, 2 * depth),
    constants.NOTE_EFFECT_TIE_MAX_HEIGHT,
    Math.max(
      constants.NOTE_EFFECT_SLUR_HEIGHT,
      width * constants.NOTE_EFFECT_TIE_HEIGHT_RATIO,
    ),
  );
}
