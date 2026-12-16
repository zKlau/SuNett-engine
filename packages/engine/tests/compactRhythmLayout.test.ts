/**
 * @jest-environment jsdom
 */
import { BravuraNotationGlyphs } from "../src/constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../src/constants/tabRendererConstants";
import { TabsRenderer } from "../src/utils/tabs/tabsRenderer";
import type { TabRendererOptions } from "../src/types/UI/rendererOptions";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeSong,
  makeTrack,
} from "./fixtures";

const compact: TabRendererOptions = {
  virtualize: false,
  measuresPerRow: 1,
  stringSpacing: 16,
  rhythmStemLength: 24,
  measureBottomPadding: 56,
  rowGap: 8,
  notes: { fontSize: 13 },
};

class ResizeObserverStub {
  observe(): void {}
  disconnect(): void {}
}

function setupSvg(): SVGSVGElement {
  document.body.innerHTML = '<div><svg id="tabs"></svg></div>';
  return document.querySelector("#tabs") as SVGSVGElement;
}

function quarterMeasure() {
  return makeMeasureFromVoices([
    [makeBeat({ notes: [makeNote({ value: 10 })] })],
  ]);
}

describe("compact rhythm layout", () => {
  beforeAll(() => {
    globalThis.ResizeObserver =
      ResizeObserverStub as unknown as typeof ResizeObserver;
  });

  it("uses compact engine defaults and recomputes them when its container resizes", () => {
    const svg = setupSvg();
    let width = 1440;
    Object.defineProperty(svg.parentElement, "clientWidth", {
      get: () => width,
    });
    Object.defineProperty(svg, "clientWidth", { get: () => width });
    const song = makeSong([
      makeTrack(6, Array.from({ length: 8 }, quarterMeasure)),
    ]);
    const renderer = new TabsRenderer(song);
    renderer.generateMeasures(0, { virtualize: false });
    function assertLayout(
      staffHeight: number,
      fontSize: number,
      stemLength: number,
      rowPitch: number,
    ) {
      const measures = Array.from(svg.querySelectorAll(".measure"));
      const rows = Array.from(
        new Set(measures.map((measure) => Number(measure.getAttribute("y")))),
      ).sort((a, b) => a - b);
      const strings = measures[0].querySelectorAll(".string");
      const top = Number(strings[0].getAttribute("d")!.split(" ")[2]);
      const bottom = Number(strings[5].getAttribute("d")!.split(" ")[2]);
      const stem = measures[0]
        .querySelector(".rhythm-stem")!
        .getAttribute("d")!
        .split(" ");
      expect(bottom - top).toBe(staffHeight);
      expect(
        Number(
          measures[0]
            .querySelector(".tab-note-text")!
            .getAttribute("font-size"),
        ),
      ).toBe(fontSize);
      expect(Number(stem[4]) - Number(stem[2])).toBe(stemLength);
      expect(rows[1] - rows[0]).toBe(rowPitch);
      renderer.setCursor(100);
      expect(renderer.getCursorGeometry()!.height).toBe(staffHeight);
    }
    assertLayout(80, 13, 18, 150);
    width = 390;
    renderer.rerender();
    assertLayout(70, 11, 14, 133);
    expect(svg.querySelectorAll('.measure[y="18"]')).toHaveLength(1);
    width = 1440;
    renderer.rerender();
    assertLayout(80, 13, 18, 150);
    renderer.dispose();
  });

  it("shortens stems and row spacing without changing barline or cursor height", () => {
    const svg = setupSvg();
    const song = makeSong([makeTrack(6, [quarterMeasure(), quarterMeasure()])]);
    const renderer = new TabsRenderer(song);
    renderer.generateMeasures(0, compact);
    const measures = svg.querySelectorAll(".measure");
    const compactStride =
      Number(measures[1].getAttribute("y")) -
      Number(measures[0].getAttribute("y"));
    const stem = measures[0]
      .querySelector(".rhythm-stem")!
      .getAttribute("d")!
      .split(" ");
    expect(Number(stem[4]) - Number(stem[2])).toBe(16);
    const strings = measures[0].querySelectorAll(".string");
    const bottomStringY = Number(strings[5].getAttribute("d")!.split(" ")[2]);
    const barline = measures[0]
      .querySelector(".barline-end")!
      .getAttribute("d")!
      .split(" ");
    expect(Number(barline[4])).toBe(bottomStringY);
    renderer.setCursor(100);
    expect(renderer.getCursorGeometry()!.height).toBe(80);
    renderer.generateMeasures(0, {
      ...compact,
      rhythmStemLength: 42,
      measureBottomPadding: 110,
    });
    const original = svg.querySelectorAll(".measure");
    const originalStride =
      Number(original[1].getAttribute("y")) -
      Number(original[0].getAttribute("y"));
    expect(compactStride).toBeLessThan(originalStride - 40);
    renderer.dispose();
  });

  it("wraps dense bars by default on mobile and scales the SVG if wrapping is disabled", () => {
    const svg = setupSvg();
    const width = 373;
    Object.defineProperty(svg.parentElement, "clientWidth", { value: width });
    Object.defineProperty(svg, "clientWidth", { value: width });
    const beats = Array.from({ length: 32 }, () =>
      makeBeat({
        duration: makeDuration({ value: 32 }),
        notes: [makeNote({ value: 12 })],
      }),
    );
    const song = makeSong([makeTrack(6, [makeMeasureFromVoices([beats])])]);
    const renderer = new TabsRenderer(song);
    renderer.generateMeasures(0, { virtualize: false });

    expect(Number(svg.getAttribute("width"))).toBeCloseTo(width);
    expect(
      svg.querySelectorAll(".measure[measure-part]").length,
    ).toBeGreaterThan(1);
    expect(svg.querySelectorAll(".measure-index")).toHaveLength(1);
    expect(svg.querySelectorAll(".tab-note-text")).toHaveLength(beats.length);

    renderer.generateMeasures(0, { virtualize: false, wrapMeasures: false });
    expect(svg.querySelectorAll(".measure")).toHaveLength(1);
    const [, , scoreWidth, scoreHeight] = svg
      .getAttribute("viewBox")!
      .split(" ")
      .map(Number);
    expect(scoreWidth).toBeGreaterThan(width);
    expect(Number(svg.getAttribute("height"))).toBeCloseTo(
      (scoreHeight * width) / scoreWidth,
    );
    renderer.dispose();
  });

  it.each([8, -62, -92])(
    "keeps full bends and vibrato clear of the preceding row with a %ipx gap",
    (rowGap) => {
      const svg = setupSvg();
      const triplets = makeMeasureFromVoices([
        Array.from({ length: 3 }, () =>
          makeBeat({
            notes: [makeNote({ value: 8 })],
            duration: makeDuration({
              value: 16,
              tuplet_enters: 3,
              tuplet_times: 2,
            }),
          }),
        ),
      ]);
      const bend = quarterMeasure();
      bend.voices[0].beats[0].notes[0].effect.vibrato = true;
      bend.voices[0].beats[0].notes[0].effect.bend = {
        kind: "Bend",
        value: 8,
        semitone_length: 1,
        max_position: 12,
        max_value: 12,
        points: [
          { position: 0, value: 0, vibrato: false },
          { position: 12, value: 4, vibrato: false },
        ],
      };
      const renderer = new TabsRenderer(
        makeSong([makeTrack(6, [triplets, bend])]),
      );
      renderer.generateMeasures(0, { ...compact, rowGap });
      const measures = svg.querySelectorAll(".measure");
      const tuplet = measures[0].querySelector(".rhythm-tuplet-number")!;
      const bendLabel = measures[1].querySelector('[data-effect="bend"] text')!;
      const tupletBottom =
        Number(tuplet.getAttribute("y")) +
        Number(tuplet.getAttribute("font-size")) / 2;
      const bendTop =
        Number(bendLabel.getAttribute("y")) -
        Number(bendLabel.getAttribute("font-size")) / 2;
      const vibrato = measures[1].querySelector(
        '[data-effect="vibrato"] path',
      )!;
      const translateY = Number(
        vibrato
          .getAttribute("transform")!
          .match(/translate\([^ ]+ ([^)]+)\)/)![1],
      );
      const vibratoTop =
        translateY -
        BravuraNotationGlyphs.GUITAR_SHAKE.height *
          constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE;
      const vibratoBottom =
        vibratoTop +
        BravuraNotationGlyphs.GUITAR_SHAKE.height *
          constants.NOTE_EFFECT_GUITAR_SHAKE_SCALE;
      expect(vibratoTop - tupletBottom).toBeGreaterThanOrEqual(8);
      expect(bendTop - vibratoBottom).toBeGreaterThanOrEqual(8);
      const path = measures[1].querySelector('[data-effect="bend"] path')!;
      const coordinates = path.getAttribute("d")!.split(" ");
      // The first cubic ends at the arrow. The return edge closes the taper.
      expect(Number(coordinates[2]) - Number(coordinates[9])).toBe(
        constants.NOTE_EFFECT_BEND_BASE_HEIGHT +
          constants.NOTE_EFFECT_BEND_TONE_HEIGHT,
      );
      renderer.dispose();
    },
  );

  it("expands a compact footer for multiple lyric lines, including the final row", () => {
    const svg = setupSvg();
    const song = makeSong([makeTrack(6, [quarterMeasure(), quarterMeasure()])]);
    song.lyrics = {
      track_choice: 1,
      lines: [
        [0, 1, "one two"],
        [4, 1, "five six"],
      ],
    };
    const renderer = new TabsRenderer(song);
    renderer.generateMeasures(0, compact);
    const lyrics = [...svg.querySelectorAll('.lyric[data-line-index="4"]')];
    expect(lyrics).toHaveLength(2);
    lyrics.forEach((lyric) => {
      expect(Number(lyric.getAttribute("y")) + 6).toBeLessThan(
        Number(svg.getAttribute("height")),
      );
    });
    renderer.dispose();
  });
});
