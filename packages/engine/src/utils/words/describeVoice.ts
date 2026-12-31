import { SlapWords } from "../../constants/noteWords";
import type { Beat } from "../../types/beats/beat";
import type { Song } from "../../types/song";
import type { Track } from "../../types/track";
import type { NotePosition } from "../song/tiedNoteValue";
import { describeNote } from "./describeNote";
import { durationWord } from "./durationWord";
import { joinWords } from "./joinWords";

type BeatPosition = Omit<NotePosition, "note">;

export function describeVoice(
  song: Song,
  track: Track,
  measureIndex: number,
  voiceIndex: number,
): string {
  let lastDuration = "";
  const sentences: string[] = [];
  track.measures[measureIndex].voices[voiceIndex].beats.forEach(
    (beat, beatIndex) => {
      if (beat.status === "Empty" && beat.notes.length === 0) {
        return;
      }
      const position = { measureIndex, voiceIndex, beatIndex };
      const words = describeBeat(song, track, beat, position);
      const duration = durationWord(beat.duration);
      sentences.push(
        duration === lastDuration
          ? `${capitalize(words)}.`
          : `${capitalize(duration)}: ${words}.`,
      );
      lastDuration = duration;
    },
  );
  return sentences.join(" ");
}

function describeBeat(
  song: Song,
  track: Track,
  beat: Beat,
  position: BeatPosition,
): string {
  if (beat.notes.length === 0) {
    return "rest";
  }
  const lowestFirst = [...beat.notes].sort(
    (one, other) => other.string - one.string,
  );
  return joinWords([
    beat.text?.trim(),
    beat.effect?.chord?.name.trim(),
    ...lowestFirst.map((note) =>
      describeNote(song, track, { ...position, note }),
    ),
    SlapWords[beat.effect?.slap_effect],
    strokeWord(beat),
  ]);
}

function strokeWord({ effect }: Beat): string {
  if (effect?.pick_stroke && effect.pick_stroke !== "None") {
    return `${effect.pick_stroke.toLowerCase()}stroke`;
  }
  const direction = effect?.stroke?.direction ?? "None";
  return direction === "None" ? "" : `strum ${direction.toLowerCase()}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
