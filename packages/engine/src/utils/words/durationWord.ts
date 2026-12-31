import { DurationWords } from "../../constants/noteWords";
import type { Duration } from "../../types/duration";
import { joinWords } from "./joinWords";

const TRIPLET_NOTES = 3;
const TRIPLET_BEATS = 2;

export function durationWord(duration: Duration): string {
  return joinWords(
    [
      dotWord(duration),
      DurationWords[duration.value] ?? `1/${duration.value}`,
      tupletWord(duration),
    ],
    " ",
  );
}

function dotWord({ dotted, double_dotted }: Duration): string {
  if (double_dotted) {
    return "double dotted";
  }
  return dotted ? "dotted" : "";
}

function tupletWord({ tuplet_enters, tuplet_times }: Duration): string {
  if (tuplet_enters === tuplet_times) {
    return "";
  }
  return tuplet_enters === TRIPLET_NOTES && tuplet_times === TRIPLET_BEATS
    ? "triplet"
    : `${tuplet_enters} in the time of ${tuplet_times}`;
}
