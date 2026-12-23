import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import type { NoteRenderContext } from "../../types/UI/noteRenderContext";
import type {
  NoteRenderRequest,
  NotesRenderRequest,
  PositionedNoteRender,
} from "../../types/UI/notesRender";
import { annotationLevels } from "./annotationLevels";
import { graceNoteMetrics } from "./noteMetrics";
import { renderNoteEffects } from "./noteEffectsRenderer";
import {
  noteLabel,
  renderNoteElement,
  resolveGlyphWidth,
} from "./noteRendering/noteElementRenderer";
import { resolveNoteContinuations } from "./noteRendering/noteContinuationResolver";
import { fitCloseNotes } from "./scroll/fitCloseNotes";
import { createSvgElement } from "./svg";
import { stringDisplayRow } from "./stringOrder";

export function renderMeasureNotes(request: NotesRenderRequest) {
  const {
    parent,
    measure,
    measureIndex,
    beatLayouts,
    bounds,
    stringCount,
    invertStrings = false,
    reverseStrings = false,
    stringOffset = 0,
    config,
    metrics,
    previousNotes = [],
    annotations = annotationLevels([measure], metrics.fontSize),
  } = request;
  const notes: NoteRenderRequest[] = [];

  beatLayouts.forEach((beatLayout) => {
    const beat =
      measure.voices[beatLayout.voiceIndex]?.beats[beatLayout.beatIndex];
    if (!beat || beat.status === "Rest") {
      return;
    }

    beat.notes.forEach((note) => {
      const noteRequest: NoteRenderRequest = {
        parent,
        measure,
        measureIndex,
        beat,
        beatLayout,
        note,
        bounds,
        stringCount,
        invertStrings,
        reverseStrings,
        stringOffset,
        config,
        metrics: beatLayout.grace ? graceNoteMetrics(metrics) : metrics,
      };
      if (isRenderableNote(noteRequest)) {
        notes.push(noteRequest);
      }
    });
  });

  const positionedNotes = resolveNoteContinuations(
    (bounds.timeLead === undefined ? notes : fitCloseNotes(notes)).map(
      positionNote,
    ),
    request,
  );
  const effectNotes = positionedNotes.map(
    ({ request: _, label: __, ...positioned }, index) => ({
      ...positioned,
      labelVisible: !isInternalTie(positionedNotes, index),
    }),
  );
  positionedNotes.forEach(({ request: noteRequest, context, label }, index) => {
    if (effectNotes[index].labelVisible) {
      renderNoteElement(noteRequest, context, label);
    }
  });
  renderNoteEffects({
    parent,
    notes: effectNotes,
    classPrefix: config.classPrefix,
    spans: annotations.spans,
    spanY: bounds.y + constants.MEASURE_TOP_PADDING - annotations.spanOffset,
    staffTop: bounds.y + constants.MEASURE_TOP_PADDING,
    stringSpacing: bounds.stringSpacing,
    measureStartX: bounds.x,
    measureEndX: bounds.x + bounds.width,
    previousNotes,
    previousMeasure: request.trackMeasures?.[measureIndex - 1],
    nextMeasure: request.nextMeasure,
    nextRowMeasure: request.nextRowMeasure,
  });

  return effectNotes;
}

function positionNote(request: NoteRenderRequest): PositionedNoteRender {
  const {
    measure,
    measureIndex,
    beat,
    beatLayout,
    note,
    bounds,
    stringCount,
    invertStrings,
    reverseStrings,
    config,
    metrics,
  } = request;
  const stringRow = stringDisplayRow(
    note.string - request.stringOffset,
    stringCount,
    reverseStrings,
    invertStrings,
  );
  const y =
    bounds.y + constants.MEASURE_TOP_PADDING + stringRow * bounds.stringSpacing;
  const context: NoteRenderContext = {
    note,
    beat,
    measure,
    measureIndex,
    voiceIndex: beatLayout.voiceIndex,
    beatIndex: beatLayout.beatIndex,
    x: beatLayout.x,
    y,
    fontSize: metrics.fontSize,
    createElement: createSvgElement,
  };
  const glyphWidth = resolveGlyphWidth(
    noteLabel(note),
    context.fontSize,
    config,
    metrics,
  );

  return {
    request,
    context,
    width: beatLayout.width,
    glyphWidth,
    glyphHeight: metrics.backgroundHeight,
    label: noteLabel(note),
    displayValue: note.value,
    deferBend: false,
    grace: beatLayout.grace,
  };
}

function isInternalTie(
  notes: PositionedNoteRender[],
  currentIndex: number,
): boolean {
  const current = notes[currentIndex].context;
  if (current.note.kind !== "Tie") {
    return false;
  }
  return notes.slice(0, currentIndex).some(({ context }) => {
    return (
      context.voiceIndex === current.voiceIndex &&
      context.beatIndex === current.beatIndex - 1 &&
      context.note.string === current.note.string
    );
  });
}

function isRenderableNote(request: NoteRenderRequest): boolean {
  const { note, stringCount, stringOffset } = request;
  const index = note.string - stringOffset;
  return note.kind !== "Rest" && index >= 0 && index < stringCount;
}
