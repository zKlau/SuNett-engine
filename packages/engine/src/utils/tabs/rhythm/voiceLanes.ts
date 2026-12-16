import type { Measure } from "../../../types/measure";

export function rhythmVoices(measure: Measure): number[] {
  return measure.voices.flatMap((voice, voiceIndex) =>
    voice.beats.some((beat) => beat.status === "Normal") ? [voiceIndex] : [],
  );
}

export function rhythmBaselineOffset(lane: number, stemLength: number): number {
  return stemLength + Math.max(0, lane) * stemLength;
}
