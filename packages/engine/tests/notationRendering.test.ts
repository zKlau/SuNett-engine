/**
 * @jest-environment jsdom
 */
import { TabsRenderer } from "../src/utils/tabs/tabsRenderer";
import type { Beat } from "../src/types/beats/beat";
import type { Measure } from "../src/types/measure";
import type { Song } from "../src/types/song";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeSong,
  makeTrack,
} from "./fixtures";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function setupSvg(): SVGSVGElement {
  document.body.innerHTML = '<div><svg id="tabs"></svg></div>';
  return document.querySelector("#tabs") as SVGSVGElement;
}

function render(
  measures: Measure[],
  song: Partial<Song> = {},
  measuresPerRow = 2,
) {
  const svg = setupSvg();
  const renderer = new TabsRenderer({
    ...makeSong([makeTrack(6, measures)]),
    ...song,
  });
  renderer.generateMeasures(0, { virtualize: false, measuresPerRow });
  return svg;
}

function beatWith(
  effect: Partial<ReturnType<typeof makeNote>["effect"]>,
  overrides: Partial<Beat> = {},
): Beat {
  const note = makeNote({ value: 5 });
  Object.assign(note.effect, effect);
  return makeBeat({ notes: [note], ...overrides });
}

function bar(...beats: Beat[]): Measure {
  return makeMeasureFromVoices([beats]);
}

const numbers = (element: Element, name: string) =>
  Number(element.getAttribute(name));

describe("tab notation rendering", () => {
  beforeAll(() => {
    globalThis.ResizeObserver =
      ResizeObserverStub as unknown as typeof ResizeObserver;
  });

  it("shows section markers and later tempo changes", () => {
    const header = { tempo: 0, marker: null };
    const svg = render([bar(beatWith({})), bar(beatWith({}))], {
      tempo: 212,
      measure_headers: [
        { ...header, tempo: 212, marker: { title: "Intro", color: 0 } },
        { ...header, tempo: 210 },
      ] as unknown as Song["measure_headers"],
    });

    expect(svg.querySelector(".section-marker")!.textContent).toBe("Intro");
    const changes = svg.querySelectorAll('[measure-index="1"] .tempo');
    expect(Array.from(changes, (text) => text.textContent)).toEqual([
      "210 BPM",
    ]);
  });

  it("lines up simultaneous notes of different voices", () => {
    const eighth = makeDuration({ value: 8 });
    const svg = render([
      makeMeasureFromVoices([
        [beatWith({}), beatWith({})],
        Array.from({ length: 4 }, () => beatWith({}, { duration: eighth })),
      ]),
    ]);

    const xs = Array.from(svg.querySelectorAll(".tab-note"), (note) =>
      numbers(note, "x"),
    );
    expect(xs).toHaveLength(6);
    expect(new Set(xs).size).toBe(4);
  });

  it("puts palm mute on one level for the whole row and continues it", () => {
    const svg = render([
      bar(beatWith({ palm_mute: true }, { text: "Softly" })),
      bar(
        beatWith({ palm_mute: true, accentuated_note: true }),
        beatWith({ palm_mute: true, staccato: true, accentuated_note: true }),
      ),
    ]);

    const labels = Array.from(
      svg.querySelectorAll('[data-effect="palm-mute"] text'),
    );
    expect(labels).toHaveLength(1);
    const lineYs = Array.from(
      svg.querySelectorAll('[data-effect="palm-mute"] [stroke-dasharray]'),
      (line) => Number(line.getAttribute("d")!.split(" ")[2]),
    );
    expect(lineYs).toEqual([numbers(labels[0], "y"), numbers(labels[0], "y")]);
  });

  it("draws a dot next to a dotted rest", () => {
    const rest = (dotted: boolean) =>
      bar(
        makeBeat({
          status: "Rest",
          duration: makeDuration({ value: 2, dotted }),
        }),
      );

    expect(render([rest(false)]).querySelector(".rhythm-dot")).toBeNull();
    expect(render([rest(true)]).querySelector(".rhythm-dot")).not.toBeNull();
  });

  it("gives every complete tuplet its own bracket", () => {
    const triplet = makeDuration({
      value: 8,
      tuplet_enters: 3,
      tuplet_times: 2,
    });
    const svg = render([
      bar(
        ...Array.from({ length: 6 }, () => beatWith({}, { duration: triplet })),
      ),
    ]);

    expect(svg.querySelectorAll(".rhythm-tuplet-number")).toHaveLength(2);
  });

  it("carries a hammer-on across the barline", () => {
    const svg = render([bar(beatWith({ hammer: true })), bar(beatWith({}))]);

    expect(svg.querySelectorAll('[data-effect="hammer"] path')).toHaveLength(1);
  });

  it("slopes both halves of a slide that wraps to the next row", () => {
    const target = beatWith({});
    target.notes[0].value = 9;
    const svg = render(
      [bar(beatWith({ slides: ["ShiftSlideTo"] })), bar(target)],
      {},
      1,
    );

    const lines = Array.from(
      svg.querySelectorAll('[data-effect="slide"] path'),
      (path) => path.getAttribute("d")!.split(" ").map(Number),
    );
    expect(lines).toHaveLength(2);
    lines.forEach(([, startX, startY, , endX, endY]) => {
      expect(endX).toBeGreaterThan(startX);
      expect(endY).toBeLessThan(startY);
    });
  });

  it("keeps a section marker above wrapped text in the first row", () => {
    const text = "Play rhythm parts with all downstrokes ".repeat(12);
    const svg = render([bar(beatWith({}, { text }))], {
      measure_headers: [
        { tempo: 0, marker: { title: "Intro", color: 0 } },
      ] as unknown as Song["measure_headers"],
    });

    const markerY = numbers(svg.querySelector(".section-marker")!, "y");
    const textYs = Array.from(svg.querySelectorAll(".beat-text"), (line) =>
      numbers(line, "y"),
    );
    expect(textYs.length).toBeGreaterThan(2);
    expect(markerY).toBeGreaterThan(0);
    expect(Math.min(...textYs) - markerY).toBeGreaterThan(7);
  });
});
