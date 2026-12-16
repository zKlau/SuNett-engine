import type { Measure } from "../../../types/measure";
import type { RhythmBeat } from "../../../types/UI/rhythmRender";
import { sum } from "../../functions/sum";
import { TIME_PRECISION } from "../../timing/beatLengths";

const EIGHTH = 1 / 8;
const QUARTER = 1 / 4;
const DEFAULT_EIGHTHS_PER_BEAM = 2;

type BeamWindow = { start: number; end: number };

export function resolveBeamWindows(
  measure: Measure,
  beats: RhythmBeat[],
): BeamWindow[] {
  const numerator = measure.time_signature?.numerator || 4;
  const denominator = measure.time_signature?.denominator?.value || 4;
  const custom = customWindows(measure, numerator / denominator);
  if (custom) {
    return custom;
  }
  if (denominator >= 8) {
    return toWindows(compoundGroups(numerator).map((n) => n / denominator));
  }

  const quarters = toWindows(
    Array.from({ length: (numerator * 4) / denominator }, () => QUARTER),
  );
  return quarters.length === 4 ? joinHalves(quarters, beats) : quarters;
}

export function beamWindowIndex(windows: BeamWindow[], start: number): number {
  const index = windows.findIndex(({ end }) => start < end - TIME_PRECISION);
  return index < 0 ? windows.length : index;
}

function customWindows(
  measure: Measure,
  measureLength: number,
): BeamWindow[] | undefined {
  const beams = measure.time_signature?.beams?.filter((count) => count > 0);
  if (
    !beams?.length ||
    beams.every((count) => count === DEFAULT_EIGHTHS_PER_BEAM)
  ) {
    return undefined;
  }
  const total = sum(beams) * EIGHTH;
  return Math.abs(total - measureLength) < TIME_PRECISION
    ? toWindows(beams.map((count) => count * EIGHTH))
    : undefined;
}

function compoundGroups(numerator: number): number[] {
  if (numerator % 3 === 0) {
    return Array.from({ length: numerator / 3 }, () => 3);
  }
  const pairs = Array.from({ length: Math.floor(numerator / 2) }, () => 2);
  if (numerator % 2 === 1) {
    pairs[0] = (pairs[0] ?? 0) + 1;
  }
  return pairs;
}

function joinHalves(windows: BeamWindow[], beats: RhythmBeat[]): BeamWindow[] {
  return [0, 2].flatMap((index) => {
    const half = { start: windows[index].start, end: windows[index + 1].end };
    const onlyEighths = beats
      .filter(
        ({ start }) =>
          start >= half.start - TIME_PRECISION &&
          start < half.end - TIME_PRECISION,
      )
      .every(({ beat }) => {
        const { value, dotted, double_dotted, tuplet_enters } = beat.duration;
        return (
          beat.status === "Normal" &&
          value === 8 &&
          !dotted &&
          !double_dotted &&
          tuplet_enters <= 1
        );
      });
    return onlyEighths ? [half] : [windows[index], windows[index + 1]];
  });
}

function toWindows(lengths: number[]): BeamWindow[] {
  let start = 0;
  return lengths.map((length) => {
    const window = { start, end: start + length };
    start = window.end;
    return window;
  });
}
