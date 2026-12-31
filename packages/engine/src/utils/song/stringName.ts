import type { Song } from "../../types/song";
import type { Track } from "../../types/track";
import { tuningNoteName } from "../tabs/stringTuning";
import { openStringPitch } from "./stringIndex";

/**
 * The name of the string a note is played on, such as `"D"`. Strings that
 * share a note name are told apart in words, such as `"high E"` and `"low E"`,
 * so the name stays clear when it is read aloud.
 * @param song The song the track belongs to.
 * @param track The track the note belongs to.
 * @param noteString The note's `string` number.
 * @returns The name, or an empty string if the string does not exist.
 */
export function stringName(
  song: Song | undefined,
  track: Track,
  noteString: number,
): string {
  const pitch = openStringPitch(song, track, noteString);
  if (pitch === undefined) {
    return "";
  }

  const name = tuningNoteName(pitch);
  const sameName = track.strings
    .map(([, open]) => open)
    .filter((open) => tuningNoteName(open) === name);
  const highest = Math.max(...sameName);
  const lowest = Math.min(...sameName);
  if (lowest === highest) {
    return name;
  }
  if (pitch === highest) {
    return `high ${name}`;
  }
  return pitch === lowest ? `low ${name}` : `middle ${name}`;
}
