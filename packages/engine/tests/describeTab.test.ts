import type { Beat } from "../src/types/beats/beat";
import type { MeasureHeader } from "../src/types/measure";
import type { Note } from "../src/types/note";
import type { BendEffect } from "../src/types/notes/effects/bend";
import type { NoteEffect } from "../src/types/notes/noteEffects";
import type { Song } from "../src/types/song";
import { describeTab, stringName } from "../src";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeTrack,
} from "./fixtures";

const STANDARD_TUNING = [64, 59, 55, 50, 45, 40];

function makeSong(
  bars: Beat[][][],
  headers: Partial<MeasureHeader>[] = [],
  overrides: Partial<Song> = {},
): Song {
  const track = makeTrack(6, bars.map(makeMeasureFromVoices));
  track.strings = STANDARD_TUNING.map((pitch, index) => [index, pitch]);
  return {
    tempo: 120,
    hide_tempo: false,
    tracks: [track],
    measure_headers: bars.map((_, index) => ({
      tempo: 0,
      repeat_close: 0,
      time_signature: { numerator: 4, denominator: makeDuration() },
      ...headers[index],
    })),
    ...overrides,
  } as unknown as Song;
}

function play(value: number, string = 3, overrides: Partial<Note> = {}): Beat {
  return makeBeat({ notes: [makeNote({ value, string, ...overrides })] });
}

function withEffect(effect: Partial<NoteEffect>): Beat {
  const note = makeNote({ value: 5, string: 3 });
  return makeBeat({
    notes: [{ ...note, effect: { ...note.effect, ...effect } }],
  });
}

function firstBar(...beats: Beat[]): string {
  return describeTab(makeSong([[beats]]), 0)[0];
}

describe("describeTab", () => {
  it("names the bar, its time, tempo, strings and frets", () => {
    expect(describeTab(makeSong([[[play(3), play(0, 2)]]]), 0)).toEqual([
      "Bar 1. 4/4 time, 120 BPM. Quarter: D string fret 3. G string open.",
    ]);
  });

  it("reads a chord from the lowest string up", () => {
    const beat = makeBeat({
      notes: [
        makeNote({ value: 0, string: 0 }),
        makeNote({ value: 3, string: 5 }),
      ],
    });
    expect(firstBar(beat)).toContain(
      "low E string fret 3, high E string open.",
    );
  });

  it("joins silent bars and keeps their numbers", () => {
    const rest = makeBeat({ status: "Rest" });
    const song = makeSong([[[play(3)]], [[rest]], [[rest]], [[play(5)]]]);
    expect(describeTab(song, 0).slice(1)).toEqual([
      "Bars 2 to 3. Rest.",
      "Bar 4. Quarter: D string fret 5.",
    ]);
  });

  it("says only what changes from bar to bar", () => {
    const song = makeSong(
      [[[play(1)]], [[play(1)]], [[play(1)]]],
      [
        { repeat_open: true },
        { tempo: 90.123, marker: { title: " Chorus ", color: 0 } },
        {
          repeat_close: 2,
          time_signature: {
            numerator: 3,
            denominator: makeDuration(),
            beams: [],
          },
        },
      ],
    );
    expect(describeTab(song, 0).map((bar) => bar.split(". ")[1])).toEqual([
      "4/4 time, 120 BPM, repeat starts",
      "Chorus, 90.12 BPM",
      "3/4 time, repeat ends, 2 times",
    ]);
  });

  it("leaves out a hidden tempo and a free time signature", () => {
    const song = makeSong([[[play(1)]]], [{ free_time: true }], {
      hide_tempo: true,
    });
    expect(describeTab(song, 0)[0]).toBe("Bar 1. Quarter: D string fret 1.");
  });

  it("gives a held note the fret it is held from, across bars", () => {
    const held = play(0, 3, { kind: "Tie" });
    const song = makeSong([[[play(7)]], [[held, held]]]);
    expect(describeTab(song, 0)[1]).toBe(
      "Bar 2. Quarter: D string fret 7, held. D string fret 7, held.",
    );
  });

  it("reads voices that sound together", () => {
    const song = makeSong([[[play(3)], [play(0, 5)]]]);
    expect(describeTab(song, 0)[0]).toContain(
      "D string fret 3. At the same time: Quarter: low E string open.",
    );
  });

  it("names drums", () => {
    const song = makeSong([[[play(38), play(99)]]]);
    song.tracks[0].percussion_track = true;
    expect(describeTab(song, 0)[0]).toContain("Quarter: snare. Drum 99.");
  });

  it("says a length only when it changes", () => {
    const eighth = makeDuration({
      value: 8,
      tuplet_enters: 3,
      tuplet_times: 2,
    });
    const dotted = makeDuration({ value: 2, dotted: true });
    expect(
      firstBar(
        { ...play(1), duration: eighth },
        { ...play(2), duration: eighth },
        { ...play(3), duration: dotted },
      ),
    ).toContain(
      "Eighth triplet: D string fret 1. D string fret 2. Dotted half: D string fret 3.",
    );
  });

  it.each<[string, Partial<NoteEffect>]>([
    ["palm mute", { palm_mute: true }],
    ["ghost note", { ghost_note: true }],
    ["slide to the next note", { slides: ["LegatoSlideTo"] }],
    ["pinch harmonic", { harmonic: { kind: "Pinch" } }],
    ["bend a full tone", { bend: makeBend([0, 4]) }],
    ["bend a half tone", { bend: makeBend([0, 2, 0]) }],
    ["bend 1.5 tones", { bend: makeBend([6]) }],
  ])("says %s", (words, effect) => {
    expect(firstBar(withEffect(effect))).toContain(`fret 5, ${words}.`);
  });

  it("says nothing extra for an effect that is not drawn", () => {
    const bend = { ...makeBend([]), kind: "None" } as BendEffect;
    expect(firstBar(withEffect({ bend, slides: ["None"] }))).toContain(
      "fret 5.",
    );
  });

  it("gives an empty list for a track that does not exist", () => {
    expect(describeTab(makeSong([]), 4)).toEqual([]);
  });
});

describe("stringName", () => {
  it("tells strings with the same note apart", () => {
    const song = makeSong([[[]]]);
    const names = STANDARD_TUNING.map((_, index) =>
      stringName(song, song.tracks[0], index),
    );
    expect(names).toEqual(["high E", "B", "G", "D", "A", "low E"]);
  });

  it("is empty for a string that does not exist", () => {
    const song = makeSong([[[]]]);
    expect(stringName(song, song.tracks[0], 9)).toBe("");
  });
});

function makeBend(values: number[]): BendEffect {
  return {
    kind: "Bend",
    value: 0,
    points: values.map((value, position) => ({
      position,
      value,
      vibrato: false,
    })),
    semitone_length: 1,
    max_position: 12,
    max_value: 12,
  };
}
