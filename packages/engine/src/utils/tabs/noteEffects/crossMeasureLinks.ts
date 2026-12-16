import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Measure } from "../../../types/measure";
import type { Note } from "../../../types/note";
import type {
  NoteEffectsRenderRequest,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import {
  isLastVoiceBeat,
  noteCurveAnchor,
  noteCurveDirection,
  noteEdgeX,
} from "./effectLayout";
import {
  createEffectGroup,
  createEffectPath,
  createSlurPath,
} from "./effectSvg";
import { slideLine } from "./slideRenderer";

export function renderCrossMeasureLinks(request: NoteEffectsRenderRequest) {
  request.notes
    .filter(({ context }) => context.beatIndex === 0)
    .forEach((target) => renderIncomingLink(request, target));
  if (request.nextRowMeasure) {
    renderOutgoingLinks(request, request.nextRowMeasure);
  }
}

function renderIncomingLink(
  request: NoteEffectsRenderRequest,
  target: PositionedNote,
) {
  const { voiceIndex, note } = target.context;
  const previousNotes = request.previousNotes ?? [];
  if (previousNotes.length === 0) {
    const written = request.previousMeasure?.voices[voiceIndex]?.beats
      .slice(-1)[0]
      ?.notes.find((candidate) => candidate.string === note.string);
    if (written) {
      const rises = target.displayValue >= written.value;
      renderPartialLink(request, target, { note: written, rises }, -1);
    }
    return;
  }

  const source = previousNotes.find(
    (candidate) =>
      candidate.context.voiceIndex === voiceIndex &&
      candidate.context.note.string === note.string &&
      isLastVoiceBeat(candidate),
  );
  if (source) {
    renderLink(request, source, target);
  }
}

function renderOutgoingLinks(
  request: NoteEffectsRenderRequest,
  nextMeasure: Measure,
) {
  request.notes.filter(isLastVoiceBeat).forEach((source) => {
    const { voiceIndex, note } = source.context;
    const target = nextMeasure.voices[voiceIndex]?.beats[0]?.notes.find(
      (candidate) => candidate.string === note.string,
    );
    if (target) {
      const rises = target.value >= source.displayValue;
      renderPartialLink(request, source, { note, rises }, 1);
    }
  });
}

function renderLink(
  request: NoteEffectsRenderRequest,
  source: PositionedNote,
  target: PositionedNote,
) {
  const { note } = source.context;
  const direction = noteCurveDirection(request.previousNotes ?? [], source);
  const slur = slurEffect(note, direction);
  if (slur) {
    const start = noteCurveAnchor(source, direction);
    const end = noteCurveAnchor(target, direction);
    const edge = direction < 0 ? Math.min : Math.max;
    const curveY =
      edge(start.y, end.y) + direction * constants.NOTE_EFFECT_SLUR_HEIGHT;
    appendLink(request, source, slur, createSlurPath(start, end, curveY));
  }

  const line = linkingSlide(note) && slideLine(source, target);
  if (line) {
    appendLink(request, source, "slide", createEffectPath(line));
  }
}

function renderPartialLink(
  request: NoteEffectsRenderRequest,
  entry: PositionedNote,
  { note: source, rises }: { note: Note; rises: boolean },
  side: -1 | 1,
) {
  const edgeX = side > 0 ? request.measureEndX : request.measureStartX;
  const direction = noteCurveDirection(request.notes, entry);
  const slur = slurEffect(source, direction);
  if (slur) {
    const { x, y } = noteCurveAnchor(entry, direction);
    const curveY = y + (direction * constants.NOTE_EFFECT_SLUR_HEIGHT) / 2;
    const curve = `M ${x} ${y} Q ${(x + edgeX) / 2} ${curveY} ${edgeX} ${curveY}`;
    appendLink(request, entry, slur, createEffectPath(curve));
  }

  const startX = noteEdgeX(entry, side, constants.NOTE_EFFECT_SLIDE_GAP);
  const length = Math.min(
    constants.NOTE_EFFECT_LINE_LENGTH,
    side * (edgeX - startX),
  );
  if (linkingSlide(source) && length > 0) {
    const [left, right] = [startX, startX + side * length].sort(
      (a, b) => a - b,
    );
    const offset = ((rises ? 1 : -1) * constants.NOTE_EFFECT_SLIDE_HEIGHT) / 2;
    const { y } = entry.context;
    const line = `M ${left} ${y + offset} L ${right} ${y - offset}`;
    appendLink(request, entry, "slide", createEffectPath(line));
  }
}

function appendLink(
  request: NoteEffectsRenderRequest,
  entry: PositionedNote,
  effect: string,
  path: SVGPathElement,
) {
  const { parent, classPrefix } = request;
  const group = createEffectGroup({ parent, entry, classPrefix }, effect);
  group.setAttribute("data-cross-measure", "true");
  group.append(path);
  parent.append(group);
}

function slurEffect(note: Note, direction: -1 | 1): string | undefined {
  if (note.effect?.hammer) {
    return "hammer";
  }
  return direction < 0 && linkingSlide(note) === "LegatoSlideTo"
    ? "legato-slide"
    : undefined;
}

function linkingSlide(note: Note) {
  return note.effect?.slides?.find(
    (slide) => slide === "ShiftSlideTo" || slide === "LegatoSlideTo",
  );
}
