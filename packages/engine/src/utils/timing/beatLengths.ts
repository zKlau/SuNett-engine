import type { Measure } from "../../types/measure";
import type { Voice } from "../../types/voice";
import type { Beat } from "../../types/beats/beat";
import { durationInWholeNotes } from "./durationLength";
import { measureLengthInWholeNotes } from "./measureTimeline";

const GRACE_LENGTH = 1 / 32;
const LENGTH_PRECISION = 1e-6;

export type BeatLength = {
  length: number;
  grace: boolean;
};

export function voiceBeatLengths(measure: Measure, voice: Voice): BeatLength[] {
  const lengths = voice.beats.map((beat) =>
    durationInWholeNotes(beat.duration),
  );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const overflows =
    total > measureLengthInWholeNotes(measure) + LENGTH_PRECISION;
  const beats = voice.beats.map((beat, index) => ({
    length: lengths[index],
    grace: overflows && hasOnlyGraceNotes(beat),
  }));

  let run: BeatLength[] = [];
  beats.forEach((beat) => {
    if (beat.grace) {
      run.push(beat);
      return;
    }
    const graceLength = Math.min(GRACE_LENGTH, beat.length / (2 * run.length));
    run.forEach((grace) => {
      grace.length = graceLength;
      beat.length -= graceLength;
    });
    run = [];
  });
  run.forEach((grace) => {
    grace.length = GRACE_LENGTH;
  });
  return beats;
}

function hasOnlyGraceNotes(beat: Beat): boolean {
  return (
    beat.notes.length > 0 &&
    beat.notes.every((note) => Boolean(note.effect?.grace))
  );
}
