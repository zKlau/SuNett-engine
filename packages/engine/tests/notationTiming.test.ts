import type { Beat } from "../src/types/beats/beat";
import type { Measure } from "../src/types/measure";
import type { RhythmBeat } from "../src/types/UI/rhythmRender";
import { voiceBeatLengths } from "../src/utils/timing/beatLengths";
import { resolveBeamWindows } from "../src/utils/tabs/rhythm/beamWindows";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
} from "./fixtures";

function graceBeat(): Beat {
  const note = makeNote({ value: 5 });
  note.effect.grace = { fret: 5 } as NonNullable<typeof note.effect.grace>;
  return makeBeat({ notes: [note] });
}

function quarters(count: number): Beat[] {
  return Array.from({ length: count }, () =>
    makeBeat({ notes: [makeNote({ value: 7 })] }),
  );
}

function withSignature(measure: Measure, numerator: number, value: number) {
  measure.time_signature = {
    numerator,
    denominator: makeDuration({ value }),
    beams: [2, 2, 2, 2],
  } as unknown as Measure["time_signature"];
  return measure;
}

function eighths(count: number): RhythmBeat[] {
  return Array.from({ length: count }, (_, index) => ({
    beat: makeBeat({ duration: makeDuration({ value: 8 }) }),
    start: index / 8,
    length: 1 / 8,
  })) as unknown as RhythmBeat[];
}

describe("voiceBeatLengths", () => {
  it("lets a grace beat that overfills the bar borrow from the next beat", () => {
    const measure = withSignature(
      makeMeasureFromVoices([[graceBeat(), ...quarters(4)]]),
      4,
      4,
    );

    const lengths = voiceBeatLengths(measure, measure.voices[0]);

    expect(lengths[0]).toEqual({ length: 1 / 32, grace: true });
    expect(lengths[1].length).toBeCloseTo(1 / 4 - 1 / 32);
    expect(lengths.reduce((sum, { length }) => sum + length, 0)).toBeCloseTo(1);
  });

  it("keeps grace-marked beats at full length when the bar adds up", () => {
    const measure = withSignature(
      makeMeasureFromVoices([[graceBeat(), ...quarters(3)]]),
      4,
      4,
    );

    expect(voiceBeatLengths(measure, measure.voices[0])[0]).toEqual({
      length: 1 / 4,
      grace: false,
    });
  });
});

describe("resolveBeamWindows", () => {
  const windowEnds = (numerator: number, value: number, beats: RhythmBeat[]) =>
    resolveBeamWindows(
      withSignature(makeMeasureFromVoices([[]]), numerator, value),
      beats,
    ).map(({ end }) => end * 8);

  it("beams plain eighths in half bars in 4/4", () => {
    expect(windowEnds(4, 4, eighths(8))).toEqual([4, 8]);
  });

  it("beams by the quarter when a half bar mixes durations", () => {
    const beats = eighths(8);
    beats[1].beat.duration.value = 16;

    expect(windowEnds(4, 4, beats)).toEqual([2, 4, 8]);
  });

  it.each([
    [5, [3, 5]],
    [6, [3, 6]],
    [7, [3, 5, 7]],
  ])("groups %s/8 in threes and twos", (numerator, ends) => {
    expect(windowEnds(numerator, 8, eighths(numerator))).toEqual(ends);
  });
});
