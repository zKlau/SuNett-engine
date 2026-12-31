import type { Measure } from "../../types/measure";
import type { Note } from "../../types/note";

export type NotePosition = {
  note: Note;
  measureIndex: number;
  voiceIndex: number;
  beatIndex: number;
};

export function tiedNoteValue(
  measures: Measure[] | undefined,
  { note, voiceIndex, measureIndex, beatIndex }: NotePosition,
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
