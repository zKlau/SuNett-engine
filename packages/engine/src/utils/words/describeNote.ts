import { DrumNames } from "../../constants/drumNames";
import type { Song } from "../../types/song";
import type { Track } from "../../types/track";
import { stringName } from "../song/stringName";
import { tiedNoteValue, type NotePosition } from "../song/tiedNoteValue";
import { joinWords } from "./joinWords";
import { noteEffectWords } from "./noteEffectWords";

export function describeNote(
  song: Song,
  track: Track,
  position: NotePosition,
): string {
  return joinWords([
    placeWord(song, track, position),
    ...noteEffectWords(position.note),
  ]);
}

function placeWord(song: Song, track: Track, position: NotePosition): string {
  const { note } = position;
  const value =
    note.kind === "Tie"
      ? (tiedNoteValue(track.measures, position) ?? note.value)
      : note.value;
  if (track.percussion_track) {
    return DrumNames[value] ?? `drum ${value}`;
  }

  const string = `${stringName(song, track, note.string)} string`.trimStart();
  if (note.kind === "Dead") {
    return `${string} muted`;
  }
  return value === 0 ? `${string} open` : `${string} fret ${value}`;
}
