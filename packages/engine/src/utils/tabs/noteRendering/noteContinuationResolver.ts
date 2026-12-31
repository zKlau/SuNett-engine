import { isReleaseBend } from "../../../types/notes/effects/bend";
import type {
  NotesRenderRequest,
  PositionedNoteRender,
} from "../../../types/UI/notesRender";
import { tiedNoteValue } from "../../song/tiedNoteValue";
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
          tiedNoteValue(request.trackMeasures, entry.context) ??
          entry.context.note.value)
        : entry.context.note.value;
    const label = noteLabel(
      entry.context.note,
      entry.context.note.kind === "Tie" ? displayValue : undefined,
    );
    const bend = entry.context.note.effect.bend;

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
        entry.request.metrics,
      ),
      deferBend,
    });
    return resolved;
  }, []);
}
