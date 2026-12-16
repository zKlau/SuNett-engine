import type { Beat } from "../../../types/beats/beat";
import type { Measure } from "../../../types/measure";
import type { RhythmBeat } from "../../../types/UI/rhythmRender";
import { sum } from "../../functions/sum";
import { TIME_PRECISION } from "../../timing/beatLengths";
import { beamWindowIndex, resolveBeamWindows } from "./beamWindows";

export function collectBeamGroups(
  measure: Measure,
  beats: RhythmBeat[],
): RhythmBeat[][] {
  const windows = resolveBeamWindows(measure, beats);
  const groups: RhythmBeat[][] = [];
  let group: RhythmBeat[] = [];
  let previousTuplet = "";
  let previousWindow = -1;

  beats.forEach((entry) => {
    const { beat, start } = entry;
    const window = beamWindowIndex(windows, start);
    const beamable =
      beat.status !== "Empty" &&
      (beat.duration.value >= 8 || Boolean(beat.display?.force_beam));
    const currentTuplet = tupletKey(beat);
    const crossesWindow =
      window !== previousWindow && !beat.display?.force_beam;

    if (
      crossesWindow ||
      !beamable ||
      beat.display?.break_beam ||
      currentTuplet !== previousTuplet
    ) {
      appendRhythmGroup(groups, group);
      group = [];
    }
    if (beamable) {
      group.push(entry);
    }
    previousTuplet = currentTuplet;
    previousWindow = window;
  });
  appendRhythmGroup(groups, group);
  return groups;
}

export function collectTupletGroups(beats: RhythmBeat[]): RhythmBeat[][] {
  const groups: RhythmBeat[][] = [];
  let group: RhythmBeat[] = [];
  let key = "";

  beats.forEach((entry) => {
    const currentKey = tupletKey(entry.beat);
    if (currentKey !== key) {
      appendRhythmGroup(groups, group);
      group = [];
      key = currentKey;
    }
    if (currentKey === "") {
      return;
    }
    group.push(entry);
    if (isCompleteTuplet(group)) {
      appendRhythmGroup(groups, group);
      group = [];
    }
  });
  appendRhythmGroup(groups, group);
  return groups;
}

export function tupletKey(beat: Beat): string {
  if (beat.duration.tuplet_enters <= 1) {
    return "";
  }
  return `${beat.duration.tuplet_enters}:${beat.duration.tuplet_times}`;
}

function isCompleteTuplet(group: RhythmBeat[]): boolean {
  const shortest = Math.max(...group.map(({ beat }) => beat.duration.value));
  const span = group[0].beat.duration.tuplet_times / shortest;
  const length = sum(group.map((entry) => entry.length));
  const spans = length / span;
  return (
    spans > 1 - TIME_PRECISION &&
    Math.abs(spans - Math.round(spans)) < TIME_PRECISION
  );
}

function appendRhythmGroup(groups: RhythmBeat[][], group: RhythmBeat[]) {
  if (group.length > 0) {
    groups.push(group);
  }
}
