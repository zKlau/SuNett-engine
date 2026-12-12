import { isReleaseBend } from "../../../types/notes/effects/bend";
import type { Measure } from "../../../types/measure";
import type { NoteRenderContext } from "../../../types/UI/noteRenderContext";
import type {
  NotesRenderRequest,
  PositionedNoteRender,
} from "../../../types/UI/notesRender";
import {
  findNextNote,
  findPreviousMeasureNote,
  findPreviousNote,
} from "../noteEffects/effectLayout";
import { noteLabel, resolveGlyphWidth } from "./noteElementRenderer";

export function resolveNoteContinuations(
  notes: PositionedNoteRender[],
  request: NotesRenderRequest,
): PositionedNoteRender[] {
  return notes.reduce<PositionedNoteRender[]>((resolved, entry, index) => {
    const previous =
      findPreviousNote([...resolved, entry], index) ??
      findPreviousMeasureNote(
        request.previousMeasureNotes ?? request.previousNotes ?? [],
        entry,
      );
    const displayValue =
      entry.context.note.kind === "Tie"
        ? (previous?.displayValue ??
          unmountedTieValue(request.trackMeasures, entry.context) ??
          entry.context.note.value)
        : entry.context.note.value;
    const label = noteLabel(
      entry.context.note,
      entry.context.note.kind === "Tie" ? displayValue : undefined,
    );
    const bend = entry.context.note.effect.bend;
    // A held tie prolongs the pitch, not the position of its attack. Only
    // defer to a release on the immediately following beat of this voice.
    let deferBend = false;
    if (bend && bend.kind !== "None" && !isReleaseBend(bend)) {
      const { voiceIndex, beatIndex, measure, note } = entry.context;
      const next =
        beatIndex === measure.voices[voiceIndex].beats.length - 1
          ? request.nextMeasure?.voices[voiceIndex]?.beats[0]?.notes.find(
              (candidate) => candidate.string === note.string,
            )
          : findNextNote(notes, index)?.context.note;
      deferBend = Boolean(
        next?.kind === "Tie" &&
        next.effect.bend &&
        isReleaseBend(next.effect.bend),
      );
    }

    resolved.push({
      ...entry,
      label,
      displayValue,
      glyphWidth: resolveGlyphWidth(
        label,
        entry.context.fontSize,
        request.config,
        request.metrics,
      ),
      deferBend,
    });
    return resolved;
  }, []);
}

// At the first visible fragment there may be no positioned source. Walk
// back through ties without mounting offscreen rows or changing raw notes.
function unmountedTieValue(
  measures: Measure[] | undefined,
  { note, voiceIndex, measureIndex, beatIndex }: NoteRenderContext,
): number | undefined {
  if (!measures) {
    return undefined;
  }
  for (let index = measureIndex; index >= 0; index--) {
    const beats = measures[index].voices[voiceIndex]?.beats;
    if (!beats) {
      break;
    }
    const end = index === measureIndex ? beatIndex : beats.length;
    for (let i = end - 1; i >= 0; i--) {
      const previous = beats[i].notes.find((n) => n.string === note.string);
      if (!previous || beats[i].status === "Rest") {
        return undefined;
      }
      if (previous.kind !== "Tie") {
        return previous.value;
      }
    }
  }
  return undefined;
}
