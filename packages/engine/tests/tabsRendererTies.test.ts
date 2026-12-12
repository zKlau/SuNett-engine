/**
 * @jest-environment jsdom
 */
import { BravuraNotationGlyphs } from "../src/constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../src/constants/tabRendererConstants";
import type { Track } from "../src/types/track";
import { TabsRenderer } from "../src/utils/tabs/tabsRenderer";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeSong,
  makeTrack,
} from "./fixtures";

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

function setupSvg(): SVGSVGElement {
  document.body.innerHTML = '<div><svg id="tabs"></svg></div>';
  return document.querySelector("#tabs") as SVGSVGElement;
}

function makeTiedTrack(): Track {
  return makeTrack(6, [
    makeMeasureFromVoices([[chord([10, 8])]]),
    makeMeasureFromVoices([[chord([11, 9], 1, true)]]),
  ]);
}

function makeBendEffect() {
  return {
    ...makeNote().effect,
    bend: {
      kind: "Bend" as const,
      value: 100,
      semitone_length: 1,
      max_position: 12,
      max_value: 12,
      points: [
        { position: 0, value: 0, vibrato: false },
        { position: 3, value: 4, vibrato: false },
        { position: 12, value: 4, vibrato: false },
      ],
    },
  };
}

function makeBendContinuationTrack(): Track {
  const bent = makeNote({ value: 3, effect: makeBendEffect() });
  return makeTrack(6, [
    makeMeasureFromVoices([[makeBeat({ notes: [bent] })]]),
    makeMeasureFromVoices([[chord([4], 0, true)]]),
  ]);
}

function chord(values: number[], firstString = 1, tied = false) {
  return makeBeat({
    notes: values.map((value, index) =>
      makeNote({
        string: firstString + index,
        value,
        kind: tied ? "Tie" : "Normal",
      }),
    ),
  });
}

// JSDOM has no SVG path metrics. Sample the full strip between the two
// quadratic edges, including the rounded outline at the tips.
function expectClearTies(svg: SVGSVGElement, count: number) {
  const paths = svg.querySelectorAll(".tab-note-effect--tie path");
  expect(paths).toHaveLength(count);
  const boxes = Array.from(svg.querySelectorAll(".tab-note-bg"), (rect) => {
    const left = Number(rect.getAttribute("x"));
    const top = Number(rect.getAttribute("y"));
    return {
      left,
      top,
      right: left + Number(rect.getAttribute("width")),
      bottom: top + Number(rect.getAttribute("height")),
    };
  });
  expect(boxes.length).toBeGreaterThan(0);
  for (const path of paths) {
    const [, x0, y0, , cx, lower, x1, y1, , returnX, upper, x2, y2] = path
      .getAttribute("d")!
      .split(" ")
      .map(Number);
    const radius = Number(path.getAttribute("stroke-width")) / 2;
    expect(path.getAttribute("fill")).toBe(path.getAttribute("stroke"));
    expect([returnX, x2, y2]).toEqual([cx, x0, y0]);
    expect(radius).toBeGreaterThan(0);
    expect(x1).toBeGreaterThan(x0);
    expect(lower).toBeGreaterThan(upper);
    expect(upper).toBeGreaterThan(Math.max(y0, y1));
    const steps = Math.ceil(4 * (x1 - x0));
    let distance = Infinity;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * x0 + 2 * t * u * cx + t * t * x1;
      const base = u * u * y0 + t * t * y1;
      const top = base + 2 * t * u * upper;
      const bottom = base + 2 * t * u * lower;
      for (const box of boxes) {
        distance = Math.min(
          distance,
          Math.hypot(
            Math.max(box.left - x, 0, x - box.right),
            Math.max(box.top - bottom, 0, top - box.bottom),
          ),
        );
      }
    }
    expect(distance).toBeGreaterThan(radius);
  }
}

describe("TabsRenderer cross-measure ties", () => {
  beforeAll(() => {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver =
      ResizeObserverStub;
  });

  it("clears stacked bent frets and inherited labels across a resize", () => {
    const svg = setupSvg();
    let width = 1600;
    Object.defineProperty(svg.parentElement, "clientWidth", {
      get: () => width,
    });
    const bent = makeNote({ string: 2, value: 17, effect: makeBendEffect() });
    const track = makeTrack(6, [
      makeMeasureFromVoices([
        [
          makeBeat({ notes: [{ ...bent, value: 10 }] }),
          chord([10]),
          makeBeat({ notes: [bent] }),
        ],
      ]),
      makeMeasureFromVoices([
        [
          chord([10], 2, true),
          makeBeat({ notes: [makeNote({ string: 1, value: 17 }), bent] }),
          chord([10, 10], 1, true),
        ],
      ]),
      makeMeasureFromVoices([[chord([17, 10], 1, true)]]),
    ]);
    const renderer = new TabsRenderer(makeSong([track]));
    renderer.generateMeasures(0, { virtualize: false });
    for (width of [1600, 390, 1600]) {
      renderer.rerender();
      expect(
        Array.from(
          svg.querySelectorAll(".tab-note-text"),
          (e) => e.textContent,
        ),
      ).toEqual(["10", "10", "17", "(17)", "17", "17", "(17)", "(17)"]);
      const bends = svg.querySelectorAll(".tab-note-effect--bend");
      expect(
        Array.from(bends, (bend) => [
          bend.getAttribute("data-measure-index"),
          bend.getAttribute("data-beat-index"),
        ]),
      ).toEqual([
        ["0", "0"],
        ["0", "2"],
        ["1", "1"],
      ]);
      const rise = bends[2]
        .querySelector("path")!
        .getAttribute("d")!
        .split(" ")
        .map(Number);
      const fret = svg.querySelector(
        '[data-measure-index="1"][data-beat-index="1"][data-string="2"].tab-note',
      )!;
      const upperTie = svg.querySelector(
        '[data-measure-index="1"][data-string="1"][data-effect="tie"] path',
      )!;
      expect(rise[2]).toBeCloseTo(
        Number(fret.getAttribute("y")) - constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(
        Number(upperTie.getAttribute("d")!.split(" ")[1]),
      ).toBeGreaterThanOrEqual(rise[8]);
      expectClearTies(svg, width === 390 ? 8 : 5);
    }
    renderer.dispose();
  });

  it.each([
    [16, 13],
    [18, 14],
  ])("clears chord frets at spacing %i", (stringSpacing, fontSize) => {
    const svg = setupSvg();
    const track = makeTrack(6, [
      makeMeasureFromVoices([
        [
          chord([5, 5, 3], 3),
          makeBeat({ status: "Rest" }),
          chord([5, 5, 3], 3),
          chord([2, 2, 0], 3, true),
        ],
      ]),
      makeMeasureFromVoices([
        [chord([2, 3, 2, 0]), chord([2, 3, 2, 0], 1, true)],
      ]),
    ]);
    const renderer = new TabsRenderer(makeSong([track]));
    renderer.generateMeasures(0, { stringSpacing, notes: { fontSize } });
    expect(svg.querySelectorAll(".tab-note-text")).toHaveLength(10);
    expectClearTies(svg, 7);
    renderer.dispose();
  });

  it("keeps the middle of the arc clear of frets in another voice", () => {
    const svg = setupSvg();
    const measure = makeMeasureFromVoices([
      [chord([5]), chord([5], 1, true), chord([5], 1, true)],
      [
        makeBeat({
          duration: makeDuration({ value: 2 }),
          notes: [makeNote({ string: 2, value: 17 })],
        }),
        makeBeat({ status: "Rest" }),
      ],
    ]);
    const renderer = new TabsRenderer(makeSong([makeTrack(6, [measure])]));
    renderer.generateMeasures(0);
    const [path, continuation] = Array.from(
      svg.querySelectorAll(".tab-note-effect--tie path"),
      (p) => p.getAttribute("d")!.split(" ").map(Number),
    );
    const fretX = Number(
      svg.querySelector('.tab-note[data-string="2"]')!.getAttribute("x"),
    );
    expect(path[1]).toBeLessThan(fretX);
    expect(path[6]).toBeGreaterThan(fretX);
    expect(path.slice(6, 8)).toEqual(continuation.slice(1, 3));
    expectClearTies(svg, 2);
    renderer.dispose();
  });

  it.each([1, 2])(
    "composites touching tie tips once with %i measures per row",
    (measuresPerRow) => {
      const svg = setupSvg();
      Object.defineProperty(svg.parentElement, "clientWidth", { value: 1200 });
      const track = makeTrack(6, [
        makeMeasureFromVoices([
          [chord([17]), chord([17], 1, true), chord([17], 1, true)],
        ]),
        makeMeasureFromVoices([[chord([17], 1, true)]]),
      ]);
      const renderer = new TabsRenderer(makeSong([track]));
      renderer.generateMeasures(0, { measuresPerRow });
      const paths = svg.querySelectorAll('[data-effect="tie"] path');
      expect(paths).toHaveLength(measuresPerRow === 1 ? 4 : 3);
      const layer = paths[0].closest("[opacity]")!;
      expect(layer.getAttribute("opacity")).toBe(
        "var(--sunett-effect-opacity, 0.85)",
      );
      expect(layer.querySelector("[opacity]")).toBeNull();
      for (let i = 1; i < 3; i++) {
        expect(paths[i].closest("[opacity]")).toBe(layer);
        const end = paths[i - 1].getAttribute("d")!.split(" ").slice(6, 8);
        const start = paths[i].getAttribute("d")!.split(" ").slice(1, 3);
        expect(start).toEqual(end);
      }
      const incoming = paths[paths.length - 1];
      expect(incoming.parentElement!.getAttribute("data-measure-index")).toBe(
        "1",
      );
      if (measuresPerRow === 1) {
        expect(incoming.closest("[opacity]")).not.toBe(layer);
      }
      renderer.dispose();
    },
  );

  it("keeps both halves of a short tie when a dense measure wraps", () => {
    const svg = setupSvg();
    Object.defineProperty(svg.parentElement, "clientWidth", { value: 390 });
    const beats = Array.from({ length: 16 }, (_, index) => ({
      ...chord(index ? [0, 0] : [17, 17], 1, index > 0),
      duration: makeDuration({ value: 16 }),
    }));
    const renderer = new TabsRenderer(
      makeSong([makeTrack(6, [makeMeasureFromVoices([beats])])]),
    );
    renderer.generateMeasures(0, { virtualize: false, wrapMeasures: true });
    const parts = svg.querySelectorAll(".measure[measure-part]");
    expect(parts.length).toBeGreaterThan(1);
    for (const part of Array.from(parts).slice(1)) {
      expect(
        Array.from(
          part.querySelectorAll(".tab-note-text"),
          (e) => e.textContent,
        ),
      ).toEqual(["(17)", "(17)"]);
    }
    expectClearTies(svg, 2 * (beats.length - 1 + parts.length - 1));
    renderer.dispose();
  });

  it("connects tied chord notes across adjacent measures on one row", () => {
    const svg = setupSvg();
    new TabsRenderer(makeSong([makeTiedTrack()])).generateMeasures(0, {
      measuresPerRow: 2,
    });

    const measures = svg.querySelectorAll(".measure");
    const sourceBackgrounds =
      measures[0].querySelectorAll<SVGRectElement>(".tab-note-bg");
    const ties = measures[1].querySelectorAll(".tab-note-effect--tie path");

    expect(measures[0].querySelectorAll(".tab-note-effect--tie")).toHaveLength(
      0,
    );
    expect(ties).toHaveLength(2);
    ties.forEach((tie, index) => {
      const source = sourceBackgrounds[index];
      const values = tie.getAttribute("d")!.split(" ");
      const expectedStart =
        Number(source.getAttribute("x")) +
        Number(source.getAttribute("width")) +
        constants.NOTE_EFFECT_NOTE_GAP;

      expect(Number(values[1])).toBeCloseTo(expectedStart);
      expect(Number(values[5])).toBeGreaterThan(Number(values[2]));
      expect(Number(values[5])).toBeGreaterThan(Number(values[7]));
      expect(tie.parentElement?.getAttribute("data-placement")).toBe("below");
    });
  });

  it("splits tied notes across wrapped rows", () => {
    const svg = setupSvg();
    new TabsRenderer(makeSong([makeTiedTrack()])).generateMeasures(0, {
      measuresPerRow: 1,
    });

    const measures = svg.querySelectorAll(".measure");
    const sourceBackgrounds =
      measures[0].querySelectorAll<SVGRectElement>(".tab-note-bg");
    const destinationBackgrounds =
      measures[1].querySelectorAll<SVGRectElement>(".tab-note-bg");
    const sourceString = measures[0].querySelector(".string")!;
    const destinationString = measures[1].querySelector(".string")!;
    const measureEnd = Number(sourceString.getAttribute("d")!.split(" ")[4]);
    const measureStart = Number(
      destinationString.getAttribute("d")!.split(" ")[1],
    );
    const outgoing = measures[0].querySelectorAll(".tab-note-effect--tie path");
    const incoming = measures[1].querySelectorAll(".tab-note-effect--tie path");

    expect(outgoing).toHaveLength(2);
    expect(incoming).toHaveLength(2);
    outgoing.forEach((path, index) => {
      const values = path.getAttribute("d")!.split(" ");
      const source = sourceBackgrounds[index];

      expect(Number(values[1])).toBeCloseTo(
        Number(source.getAttribute("x")) +
          Number(source.getAttribute("width")) +
          constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(Number(values[6])).toBeCloseTo(measureEnd);
      expect(Number(values[7])).toBeCloseTo(Number(values[2]));
      expect(Number(values[5])).toBeGreaterThan(Number(values[2]));
      expect(path.parentElement?.getAttribute("data-placement")).toBe("below");
    });
    incoming.forEach((path, index) => {
      const values = path.getAttribute("d")!.split(" ");
      const destination = destinationBackgrounds[index];

      expect(Number(values[1])).toBeCloseTo(measureStart);
      expect(Number(values[6])).toBeCloseTo(
        Number(destination.getAttribute("x")) - constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(Number(values[2])).toBeCloseTo(Number(values[7]));
      expect(Number(values[5])).toBeGreaterThan(Number(values[2]));
      expect(path.parentElement?.getAttribute("data-placement")).toBe("below");
    });
    expect(
      [...measures[1].querySelectorAll(".tab-note-text")].map(
        (element) => element.textContent,
      ),
    ).toEqual(["(10)", "(8)"]);
  });

  it("keeps the bend on its attack and inherits the fret across a barline", () => {
    const svg = setupSvg();
    new TabsRenderer(makeSong([makeBendContinuationTrack()])).generateMeasures(
      0,
      { measuresPerRow: 2 },
    );

    const measures = svg.querySelectorAll(".measure");
    const bend = measures[0].querySelector(".tab-note-effect--bend")!;
    const destination = measures[1].querySelector(".tab-note")!;
    const background = measures[0].querySelector(".tab-note-bg")!;
    const paths = bend.querySelectorAll("path");
    const path = paths[0].getAttribute("d")!.split(" ");

    expect(measures[1].querySelector(".tab-note-effect--bend")).toBeNull();
    expect(destination.querySelector(".tab-note-text")!.textContent).toBe(
      "(3)",
    );
    expect(Number(path[1])).toBeCloseTo(
      Number(background.getAttribute("x")) +
        Number(background.getAttribute("width")) +
        constants.NOTE_EFFECT_NOTE_GAP,
    );
    expect(Number(path[2])).toBeCloseTo(
      Number(background.getAttribute("y")) - constants.NOTE_EFFECT_NOTE_GAP,
    );
    expect(Number(path[8])).toBeGreaterThan(Number(path[1]));
    expect(paths[1].getAttribute("d")).toBe(
      BravuraNotationGlyphs.BEND_ARROW_UP.path,
    );
    expect(bend.querySelector("text")!.textContent).toBe("full");
  });

  it("keeps a bend on its source note when the tie wraps rows", () => {
    const svg = setupSvg();
    new TabsRenderer(makeSong([makeBendContinuationTrack()])).generateMeasures(
      0,
      { measuresPerRow: 1 },
    );

    const measures = svg.querySelectorAll(".measure");

    expect(measures[0].querySelector(".tab-note-effect--bend")).not.toBeNull();
    expect(measures[1].querySelector(".tab-note-effect--bend")).toBeNull();
    expect(measures[0].querySelectorAll(".tab-note-effect--tie")).toHaveLength(
      1,
    );
    expect(measures[1].querySelectorAll(".tab-note-effect--tie")).toHaveLength(
      1,
    );
    expect(measures[1].querySelector(".tab-note-text")!.textContent).toBe(
      "(3)",
    );
  });
});
