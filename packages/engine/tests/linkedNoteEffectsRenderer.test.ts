/**
 * @jest-environment jsdom
 */
import { TabsRendererConstants as constants } from "../src/constants/tabRendererConstants";
import { renderMeasureNotes } from "../src/utils/tabs/notesRenderer";
import {
  makeBeat,
  makeBeatLayout,
  makeBounds,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeNoteConfig,
  makeNoteMetrics,
} from "./fixtures";

const SVG_NS = "http://www.w3.org/2000/svg";

function makeParent(): SVGGElement {
  return document.createElementNS(SVG_NS, "g");
}

describe("linked note effects", () => {
  it.each([
    { sourceString: 1, targetString: 1 },
    { sourceString: 1, targetString: 2 },
  ])(
    "keeps paired slides off the target fret after a hidden tie ($sourceString to $targetString)",
    ({ sourceString, targetString }) => {
      const parent = makeParent();
      const source = makeNote({ string: sourceString, value: 10 });
      const measure = makeMeasureFromVoices([
        [
          makeBeat({ notes: [source] }),
          makeBeat({
            notes: [
              makeNote({
                string: sourceString,
                value: 10,
                kind: "Tie",
                effect: { ...source.effect, slides: ["OutDownwards"] },
              }),
            ],
          }),
          makeBeat({
            notes: [
              makeNote({
                string: targetString,
                value: 10,
                effect: { ...source.effect, slides: ["IntoFromBelow"] },
              }),
            ],
          }),
        ],
      ]);
      renderMeasureNotes({
        parent,
        measure,
        measureIndex: 12,
        beatLayouts: [50, 130, 162].map((x, beatIndex) =>
          makeBeatLayout({ x, beatIndex, width: 32 }),
        ),
        bounds: makeBounds({ width: 220, stringSpacing: 16 }),
        stringCount: 6,
        config: makeNoteConfig({ fontSize: 13 }),
        metrics: makeNoteMetrics({ fontSize: 13, backgroundHeight: 15.6 }),
      });
      const target = parent.querySelector(
        '.tab-note[data-beat-index="2"] .tab-note-bg',
      )!;
      const outgoing = parent
        .querySelector('[data-slide-type="OutDownwards"] path')!
        .getAttribute("d")!
        .split(" ");
      const incoming = parent
        .querySelector('[data-slide-type="IntoFromBelow"] path')!
        .getAttribute("d")!
        .split(" ");
      expect(parent.querySelector('.tab-note[data-beat-index="1"]')).toBeNull();
      expect(Number(outgoing[1])).toBe(130 + constants.NOTE_EFFECT_NOTE_GAP);
      expect(Number(outgoing[4])).toBeLessThan(
        Number(target.getAttribute("x")) - constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(Number(incoming[4])).toBe(
        Number(target.getAttribute("x")) - constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(Number(incoming[1]) - Number(outgoing[4])).toBeGreaterThanOrEqual(
        constants.NOTE_EFFECT_SLIDE_PAIR_GAP,
      );
      expect(Number(outgoing[4])).toBeGreaterThan(Number(outgoing[1]));
      expect(Number(incoming[4])).toBeGreaterThan(Number(incoming[1]));
    },
  );

  it("omits a linked slide when the noteheads leave no forward space", () => {
    const parent = makeParent();
    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            notes: [
              makeNote({
                value: 10,
                effect: { ...makeNote().effect, slides: ["ShiftSlideTo"] },
              }),
            ],
          }),
          makeBeat({ notes: [makeNote({ value: 12 })] }),
        ],
      ]),
      measureIndex: 0,
      beatLayouts: [50, 60].map((x, beatIndex) =>
        makeBeatLayout({ x, beatIndex }),
      ),
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });
    expect(parent.querySelector(".tab-note-effect--slide")).toBeNull();
  });

  it("renders hammer-on and pull-off arcs between matching-string notes", () => {
    const hammer = makeNote({
      string: 1,
      value: 5,
      effect: { ...makeNote().effect, hammer: true },
    });
    const pullOff = makeNote({
      string: 2,
      value: 8,
      effect: { ...makeNote().effect, hammer: true },
    });
    const measure = makeMeasureFromVoices([
      [
        makeBeat({ notes: [hammer, pullOff] }),
        makeBeat({
          notes: [
            makeNote({ string: 1, value: 7 }),
            makeNote({ string: 2, value: 3 }),
          ],
        }),
      ],
    ]);
    const parent = makeParent();

    renderMeasureNotes({
      parent,
      measure,
      measureIndex: 0,
      beatLayouts: [
        makeBeatLayout({ beatIndex: 0, x: 50 }),
        makeBeatLayout({ beatIndex: 1, x: 150 }),
      ],
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    const effects = parent.querySelectorAll(
      '.tab-note-effect--hammer[data-effect="hammer"]',
    );
    expect(effects).toHaveLength(2);
    expect(effects[0].getAttribute("data-technique")).toBe("h");
    expect(effects[1].getAttribute("data-technique")).toBe("p");
    expect(effects[0].querySelector("text")).toBeNull();
    expect(effects[1].querySelector("text")).toBeNull();
    const hammerPath = effects[0]
      .querySelector("path")!
      .getAttribute("d")!
      .split(" ");
    expect(hammerPath).toContain("Q");
    expect(hammerPath[8]).toBe("Q");
    expect(Number(hammerPath[5])).toBeGreaterThan(Number(hammerPath[10]));
    const center = (Number(hammerPath[5]) + Number(hammerPath[10])) / 2;
    expect(Number(hammerPath[2]) - center).toBeCloseTo(
      constants.NOTE_EFFECT_SLUR_HEIGHT,
    );
  });

  it("renders a chained triplet hammer phrase as one outer slur", () => {
    const parent = makeParent();
    const tripletDuration = makeDuration({
      value: 16,
      tuplet_enters: 3,
      tuplet_times: 2,
    });
    const hammerEffect = { ...makeNote().effect, hammer: true };

    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            duration: tripletDuration,
            notes: [makeNote({ value: 0, effect: hammerEffect })],
          }),
          makeBeat({
            duration: tripletDuration,
            notes: [makeNote({ value: 2, effect: hammerEffect })],
          }),
          makeBeat({
            duration: tripletDuration,
            notes: [makeNote({ value: 0, effect: hammerEffect })],
          }),
        ],
      ]),
      measureIndex: 203,
      beatLayouts: [50, 100, 150].map((x, beatIndex) => {
        return makeBeatLayout({ beatIndex, x });
      }),
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    const effects = parent.querySelectorAll(".tab-note-effect--hammer");
    expect(effects).toHaveLength(1);
    expect(effects[0].getAttribute("data-technique")).toBe("h-p");
    expect(effects[0].getAttribute("data-target-beat")).toBe("2");
    expect(effects[0].getAttribute("data-tuplet")).toBe("3");
    const path = effects[0]
      .querySelector("path")!
      .getAttribute("d")!
      .split(" ");
    const center = (Number(path[5]) + Number(path[10])) / 2;
    expect(Number(path[2]) - center).toBeCloseTo(
      constants.NOTE_EFFECT_PHRASE_SLUR_HEIGHT,
    );
  });

  it("omits repeated same-measure tie labels and renders incoming arcs", () => {
    const parent = makeParent();

    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({ notes: [makeNote({ string: 1, value: 5 })] }),
          makeBeat({
            notes: [makeNote({ string: 1, value: 5, kind: "Tie" })],
          }),
        ],
      ]),
      measureIndex: 0,
      beatLayouts: [
        makeBeatLayout({ beatIndex: 0, x: 50 }),
        makeBeatLayout({ beatIndex: 1, x: 150 }),
      ],
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    const texts = parent.querySelectorAll(".tab-note-text");
    expect(texts[0].textContent).toBe("5");
    expect(texts).toHaveLength(1);
    const tie = parent.querySelector(".tab-note-effect--tie");
    expect(tie).not.toBeNull();
    const tiePath = tie!.querySelector("path")!.getAttribute("d")!.split(" ");
    expect(tiePath).toContain("Q");
    expect(tie!.getAttribute("data-placement")).toBe("below");
    expect(Number(tiePath[1])).toBeGreaterThan(50);
    expect(Number(tiePath[6])).toBe(150);
    expect(Number(tiePath[5])).toBeGreaterThan(Number(tiePath[2]));
    expect(Number(tiePath[7])).toBe(Number(tiePath[2]));
  });

  it("fits a short incoming arc between the row start and a wide label", () => {
    const parent = makeParent();
    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [makeBeat({ notes: [makeNote({ kind: "Tie", value: 17 })] })],
      ]),
      measureIndex: 1,
      beatLayouts: [makeBeatLayout({ x: 23 })],
      bounds: makeBounds({ stringSpacing: 16 }),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    const label = parent.querySelector(".tab-note-bg")!;
    const path = parent.querySelector(".tab-note-effect--tie path")!;
    const d = path.getAttribute("d")!.split(" ").map(Number);
    expect(d[1]).toBe(0);
    expect(d[6]).toBeGreaterThan(d[1]);
    expect(d[6] + Number(path.getAttribute("stroke-width")) / 2).toBeLessThan(
      Number(label.getAttribute("x")),
    );
    expect(d[5]).toBeGreaterThan(d[2]);
    expect(d[5] - d[2]).toBeLessThan(d[6] - d[1]);
  });

  it("attaches every tied chord arc below its note", () => {
    const parent = makeParent();

    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            notes: [
              makeNote({ string: 0, value: 4 }),
              makeNote({ string: 1, value: 0 }),
            ],
          }),
          makeBeat({
            notes: [
              makeNote({ string: 0, value: 4, kind: "Tie" }),
              makeNote({ string: 1, value: 0, kind: "Tie" }),
            ],
          }),
        ],
      ]),
      measureIndex: 0,
      beatLayouts: [
        makeBeatLayout({ beatIndex: 0, x: 50 }),
        makeBeatLayout({ beatIndex: 1, x: 150 }),
      ],
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    const ties = parent.querySelectorAll(".tab-note-effect--tie");
    const backgrounds = parent.querySelectorAll<SVGRectElement>(".tab-note-bg");
    expect(ties).toHaveLength(2);
    ties.forEach((tie, index) => {
      const path = tie
        .querySelector("path")!
        .getAttribute("d")!
        .split(" ")
        .map(Number);
      const source = backgrounds[index];
      const stringY = Number(source.parentElement!.getAttribute("y"));
      expect(tie.getAttribute("data-placement")).toBe("below");
      expect(path[1]).toBeCloseTo(
        Number(source.getAttribute("x")) +
          Number(source.getAttribute("width")) +
          constants.NOTE_EFFECT_NOTE_GAP,
      );
      expect(path[6]).toBe(150);
      expect(path[2]).toBeGreaterThan(stringY);
      expect(path[7]).toBe(path[2]);
      expect(path[5]).toBeGreaterThan(path[2]);
      expect((path[2] + path[5]) / 2).toBeLessThan(
        stringY + makeBounds().stringSpacing,
      );
    });
  });

  it("does not carry a hammer arc across an intervening rest", () => {
    const parent = makeParent();

    renderMeasureNotes({
      parent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            notes: [
              makeNote({
                effect: { ...makeNote().effect, hammer: true },
              }),
            ],
          }),
          makeBeat({ status: "Rest" }),
          makeBeat({ notes: [makeNote({ value: 2 })] }),
        ],
      ]),
      measureIndex: 0,
      beatLayouts: [
        makeBeatLayout({ beatIndex: 0, x: 50 }),
        makeBeatLayout({ beatIndex: 1, x: 100 }),
        makeBeatLayout({ beatIndex: 2, x: 150 }),
      ],
      bounds: makeBounds(),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });

    expect(parent.querySelector(".tab-note-effect--hammer")).toBeNull();
  });

  it("connects tied chords to matching notes in the previous measure", () => {
    const sourceParent = makeParent();
    const previousNotes = renderMeasureNotes({
      parent: sourceParent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            notes: [
              makeNote({ string: 1, value: 10 }),
              makeNote({ string: 2, value: 8 }),
            ],
          }),
        ],
      ]),
      measureIndex: 0,
      beatLayouts: [makeBeatLayout({ x: 180, width: 40 })],
      bounds: makeBounds({ x: 0, width: 200 }),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
    });
    const destinationParent = makeParent();

    renderMeasureNotes({
      parent: destinationParent,
      measure: makeMeasureFromVoices([
        [
          makeBeat({
            notes: [
              makeNote({ string: 1, value: 10, kind: "Tie" }),
              makeNote({ string: 2, value: 8, kind: "Tie" }),
            ],
          }),
        ],
      ]),
      measureIndex: 1,
      beatLayouts: [makeBeatLayout({ x: 320, width: 80 })],
      bounds: makeBounds({ x: 200, width: 200 }),
      stringCount: 6,
      config: makeNoteConfig(),
      metrics: makeNoteMetrics(),
      previousNotes,
    });

    const ties = destinationParent.querySelectorAll(
      ".tab-note-effect--tie path",
    );
    const sourceBackgrounds =
      sourceParent.querySelectorAll<SVGRectElement>(".tab-note-bg");
    const destinationBackgrounds =
      destinationParent.querySelectorAll<SVGRectElement>(".tab-note-bg");
    expect(ties).toHaveLength(2);
    expect(
      Array.from(destinationParent.querySelectorAll(".tab-note-text")).map(
        (text) => text.textContent,
      ),
    ).toEqual(["(10)", "(8)"]);
    ties.forEach((tie, index) => {
      const source = sourceBackgrounds[index];
      const destination = destinationBackgrounds[index];
      const path = tie.getAttribute("d")!.split(" ");
      const expectedStart =
        Number(source.getAttribute("x")) +
        Number(source.getAttribute("width")) +
        constants.NOTE_EFFECT_NOTE_GAP;
      const expectedEnd =
        Number(destination.getAttribute("x")) - constants.NOTE_EFFECT_NOTE_GAP;

      expect(Number(path[1])).toBeCloseTo(expectedStart);
      expect(Number(path[6])).toBeCloseTo(expectedEnd);
    });
  });
});
