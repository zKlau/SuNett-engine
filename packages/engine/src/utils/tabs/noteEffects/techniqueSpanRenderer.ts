import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type {
  EffectBeat,
  EffectRenderState,
  EffectSpan,
  NoteEffectsRenderRequest,
  PositionedNote,
  SpanRenderConfig,
} from "../../../types/UI/noteEffectsRender";
import { collectEffectBeats, isLastVoiceBeat } from "./effectLayout";
import {
  createEffectGroup,
  createMutedEffectPath,
  createSpanText,
  effectFontSize,
} from "./effectSvg";

export function renderTechniqueSpans(request: NoteEffectsRenderRequest) {
  request.spans.forEach((config, lane) => {
    collectEffectSpans(request.notes, config.active).forEach((span) => {
      renderTechniqueSpan(request, config, span, lane);
    });
  });
}

function collectEffectSpans(
  notes: PositionedNote[],
  active: SpanRenderConfig["active"],
): EffectSpan[] {
  const beats = collectEffectBeats(notes);
  const spans: EffectSpan[] = [];
  const voices = Array.from(new Set(beats.map((beat) => beat.voiceIndex)));

  voices.forEach((voiceIndex) => {
    const voiceBeats = beats.filter((beat) => beat.voiceIndex === voiceIndex);
    let start: EffectBeat | undefined;
    let end: EffectBeat | undefined;

    voiceBeats.forEach((beat) => {
      const isActive = beat.notes.some(({ context }) => active(context.note));
      const isConsecutive =
        end !== undefined && beat.beatIndex === end.beatIndex + 1;

      if (!isActive) {
        appendSpan(spans, start, end);
        start = undefined;
        end = undefined;
        return;
      }

      if (!start || !isConsecutive) {
        appendSpan(spans, start, end);
        start = beat;
      }
      end = beat;
    });

    appendSpan(spans, start, end);
  });

  return spans;
}

function appendSpan(
  spans: EffectSpan[],
  start: EffectBeat | undefined,
  end: EffectBeat | undefined,
) {
  if (start && end) {
    spans.push({ start, end });
  }
}

function renderTechniqueSpan(
  request: NoteEffectsRenderRequest,
  config: SpanRenderConfig,
  span: EffectSpan,
  lane: number,
) {
  const context = span.start.notes[0].context;
  const state: EffectRenderState = {
    parent: request.parent,
    entry: span.start.notes[0],
    classPrefix: request.classPrefix,
  };
  const group = createEffectGroup(state, config.effect);
  const fontSize = effectFontSize(context.fontSize);
  const y = request.spanY - lane * constants.NOTE_EFFECT_SPAN_LANE_HEIGHT;
  const continued = continuesFromPrevious(request, config, span);
  const continues = continuesToNext(request, config, span);
  const labelWidth =
    config.label.length *
    fontSize *
    constants.NOTE_EFFECT_SPAN_LABEL_WIDTH_RATIO;
  const startX = span.start.x - labelWidth / 2;
  const isSingle = span.start === span.end;

  group.setAttribute("data-start-beat", `${span.start.beatIndex}`);
  group.setAttribute("data-end-beat", `${span.end.beatIndex}`);
  if (!continued) {
    group.append(createSpanText(config.label, startX, y, fontSize));
  }

  if (!isSingle || config.lineOnSingle || continued || continues) {
    const lineStart = continued
      ? request.measureStartX
      : startX + labelWidth + constants.NOTE_EFFECT_SPAN_LABEL_GAP;
    const lineEnd = continues
      ? request.measureEndX
      : Math.max(
          lineStart + constants.NOTE_EFFECT_DASH_LENGTH,
          span.end.x + span.end.notes[0].glyphWidth / 2,
        );
    const line = createMutedEffectPath(`M ${lineStart} ${y} H ${lineEnd}`);
    line.setAttribute(
      "stroke-dasharray",
      `${constants.NOTE_EFFECT_DASH_LENGTH} ${constants.NOTE_EFFECT_DASH_GAP}`,
    );
    group.append(line);
    if (!continues) {
      const halfCap = constants.NOTE_EFFECT_SPAN_END_CAP_HEIGHT / 2;
      group.append(
        createMutedEffectPath(`M ${lineEnd} ${y - halfCap} V ${y + halfCap}`),
      );
    }
  }

  request.parent.append(group);
}

function continuesFromPrevious(
  { previousNotes = [] }: NoteEffectsRenderRequest,
  config: SpanRenderConfig,
  { start }: EffectSpan,
): boolean {
  return (
    start.beatIndex === 0 &&
    previousNotes.some(
      (note) =>
        note.context.voiceIndex === start.voiceIndex &&
        isLastVoiceBeat(note) &&
        config.active(note.context.note),
    )
  );
}

function continuesToNext(
  { nextMeasure }: NoteEffectsRenderRequest,
  config: SpanRenderConfig,
  { end }: EffectSpan,
): boolean {
  const nextBeat = nextMeasure?.voices[end.voiceIndex]?.beats[0];
  return (
    isLastVoiceBeat(end.notes[0]) &&
    Boolean(nextBeat?.notes.some(config.active))
  );
}
