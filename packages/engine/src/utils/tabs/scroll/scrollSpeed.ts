import { ScrollLayoutConstants as constants } from "../../../constants/scrollLayoutConstants";
import type { BeatTiming } from "../../timing/beatTimeline";
import { clamp } from "../../functions/clamp";

export type ScrollSpeedInput = {
  beats: readonly BeatTiming[];
  noteWidth: number;
  widthAhead: number;
};

export function resolveScrollSpeed(input: ScrollSpeedInput): number {
  const fastest = Math.min(
    constants.MAX_SPEED,
    input.widthAhead / constants.MIN_SECONDS_AHEAD,
  );
  const slowest = Math.min(
    constants.COMFORTABLE_SPEED,
    input.widthAhead / constants.COMFORTABLE_SECONDS_AHEAD,
  );
  const gapMs = closeNoteGap(input.beats);
  return gapMs === undefined
    ? slowest
    : clamp((input.noteWidth / gapMs) * 1000, slowest, fastest);
}

function closeNoteGap(beats: readonly BeatTiming[]): number | undefined {
  const starts = beats
    .filter(({ beat }) => beat.notes.some((note) => !note.effect?.grace))
    .map(({ startMs }) => startMs);
  const gaps = starts
    .slice(1)
    .map((startMs, index) => startMs - starts[index])
    .filter((gap) => gap >= 1)
    .sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length * constants.CLOSE_NOTES_QUANTILE)];
}
