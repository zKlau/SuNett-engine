import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Beat } from "../../../types/beats/beat";
import type { Measure } from "../../../types/measure";
import type { RhythmBeat } from "../../../types/UI/rhythmRender";
import { collectBeamGroups } from "./rhythmGroups";
import { createFlagPath, createRhythmPath } from "./rhythmSvg";

export function renderBeamGroups(
  parent: SVGGElement,
  measure: Measure,
  beats: RhythmBeat[],
  baseline: number,
) {
  collectBeamGroups(measure, beats).forEach((entries) => {
    const sounding = entries.filter(({ beat }) => beat.status === "Normal");
    if (sounding.length === 1) {
      renderFlags(parent, sounding[0], baseline);
    } else if (sounding.length > 1) {
      renderBeamGroup(parent, sounding, baseline);
    }
  });
}

export function beamLevel(beat: Beat): number {
  if (beat.duration.value < 8) {
    return 0;
  }
  return Math.max(1, Math.floor(Math.log2(beat.duration.value / 4)));
}

function renderBeamGroup(
  parent: SVGGElement,
  beats: RhythmBeat[],
  baseline: number,
) {
  const halfBeam = constants.RHYTHM_BEAM_WIDTH / 2;
  appendBeam(
    parent,
    beats[0].layout.x,
    beats[beats.length - 1].layout.x,
    baseline - halfBeam,
  );

  const maxLevel = Math.max(...beats.map(({ beat }) => beamLevel(beat)));
  for (let level = 2; level <= maxLevel; level += 1) {
    const y =
      baseline - halfBeam - (level - 1) * constants.RHYTHM_SECONDARY_BEAM_GAP;
    secondaryBeams(beats, level).forEach(([startX, endX]) => {
      appendBeam(parent, startX, endX, y, "rhythm-beam-secondary");
    });
  }
}

function secondaryBeams(
  beats: RhythmBeat[],
  level: number,
): [number, number][] {
  const beams: [number, number][] = [];
  let first = -1;

  beats.forEach(({ beat }, index) => {
    if (beamLevel(beat) < level) {
      return;
    }
    if (first < 0) {
      first = index;
    }
    const next = beats[index + 1];
    if (next && beamLevel(next.beat) >= level) {
      return;
    }
    beams.push(
      first === index
        ? beamStub(beats, index)
        : [beats[first].layout.x, beats[index].layout.x],
    );
    first = -1;
  });
  return beams;
}

function beamStub(beats: RhythmBeat[], index: number): [number, number] {
  const x = beats[index].layout.x;
  const neighbour = beats[index - 1] ?? beats[index + 1];
  const length = Math.min(
    constants.RHYTHM_BEAM_STUB_LENGTH,
    Math.abs(neighbour.layout.x - x) / 2,
  );
  return index === 0 ? [x, x + length] : [x - length, x];
}

function appendBeam(
  parent: SVGGElement,
  startX: number,
  endX: number,
  y: number,
  modifier?: string,
) {
  parent.append(
    createRhythmPath(
      `M ${startX} ${y} H ${endX}`,
      modifier ? `rhythm-beam ${modifier}` : "rhythm-beam",
      constants.RHYTHM_BEAM_WIDTH,
    ),
  );
}

function renderFlags(parent: SVGGElement, entry: RhythmBeat, baseline: number) {
  for (let level = 0; level < beamLevel(entry.beat); level += 1) {
    parent.append(
      createFlagPath(
        entry.layout.x,
        baseline - level * constants.RHYTHM_FLAG_GAP,
      ),
    );
  }
}
