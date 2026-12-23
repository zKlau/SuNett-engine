/** @jest-environment jsdom */
import { ScrollLayoutConstants } from "../src/constants/scrollLayoutConstants";
import { SunettEngine } from "../src/engine/sunettEngine";
import type { Beat } from "../src/types/beats/beat";
import type { Song } from "../src/types/song";
import type { Track } from "../src/types/track";
import { resolveScrollSpeed } from "../src/utils/tabs/scroll/scrollSpeed";
import { buildBeatTimeline } from "../src/utils/timing/beatTimeline";
import { buildSongTimeline } from "../src/utils/timing/measureTimeline";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeSong,
  makeTrack,
} from "./fixtures";

const SPEED = 100;
const LOW_FIRST = [40, 45, 50, 55, 59, 64];

class ResizeObserverStub {
  observe() {}
  disconnect() {}
}

function quarter(string: number, value = 0): Beat {
  return makeBeat({ notes: [makeNote({ string, value, kind: "Normal" })] });
}

function trackOf(bars: Beat[][], pitches = LOW_FIRST): Track {
  const track = makeTrack(
    pitches.length,
    bars.map((beats) => makeMeasureFromVoices([beats])),
  );
  track.strings = pitches.map((pitch, index) => [index + 1, pitch]);
  return track;
}

function songOf(track: Track, overrides: Partial<Song> = {}): Song {
  return {
    ...makeSong([track]),
    tempo: 120,
    version: { number: [7, 0, 0] },
    ...overrides,
  } as unknown as Song;
}

const fourBeats = () => [quarter(0, 3), quarter(1), quarter(2), quarter(5, 7)];

async function renderScroll(song: Song, pixelsPerSecond = SPEED) {
  document.body.innerHTML = "<div><svg></svg></div>";
  const target = document.querySelector("svg") as SVGSVGElement;
  const engine = new SunettEngine();
  await engine.loadSong(song);
  const render = (layout: "scroll" | "page" = "scroll") =>
    engine.render(0, { target, layout, scroll: { pixelsPerSecond } });
  render();
  return { engine, target, render };
}

const notes = () => [
  ...document.querySelectorAll<SVGGElement>(".scroll-strip .tab-note"),
];
const xOf = (note: Element) => Number(note.getAttribute("x"));
const yOf = (note: Element) => Number(note.getAttribute("y"));
const stripX = () =>
  Number(
    /translate3d\((-?[\d.]+)px/.exec(
      document.querySelector<HTMLElement>(".scroll-strip")!.style.transform,
    )?.[1],
  );

beforeEach(() => {
  Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });
});

describe("scroll layout", () => {
  it("places every note at its time", async () => {
    await renderScroll(songOf(trackOf([fourBeats(), fourBeats()])));

    expect(notes().map(xOf)).toEqual(
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((seconds) => seconds * SPEED),
    );
  });

  it("follows tempo and time signature changes", async () => {
    const track = trackOf([fourBeats(), fourBeats().slice(0, 3), fourBeats()]);
    track.measures[1].time_signature = {
      numerator: 3,
      denominator: makeDuration({ value: 4 }),
    } as never;
    const song = songOf(track, {
      measure_headers: [{}, { tempo: 60 }, {}] as never,
    });
    await renderScroll(song);
    const timeline = buildBeatTimeline(track, buildSongTimeline(song, track));

    notes().forEach((note, index) => {
      expect(xOf(note)).toBeCloseTo(
        (timeline.beats[index].startMs / 1000) * SPEED,
      );
    });
  });

  it.each([
    ["low to high", LOW_FIRST, [5, 4, 3, 0]],
    ["high to low", [...LOW_FIRST].reverse(), [0, 1, 2, 5]],
    ["bass", [28, 33, 38, 43], [3, 2, 1]],
  ])("puts the highest string on top: %s", async (_, pitches, rows) => {
    await renderScroll(songOf(trackOf([fourBeats()], pitches)));
    const strings = [...document.querySelectorAll(".scroll-frame .string")].map(
      (line) => Number(/ (-?[\d.]+) H/.exec(line.getAttribute("d")!)?.[1]),
    );

    expect(notes().map((note) => strings.indexOf(yOf(note)))).toEqual(rows);
  });

  it("keeps the target note under the playhead while seeking", async () => {
    const { engine } = await renderScroll(
      songOf(trackOf([fourBeats(), fourBeats()])),
    );
    const start = stripX();

    engine.seek(1500);

    expect(start - stripX()).toBeCloseTo(1.5 * SPEED);
  });

  it("only draws bars near the playhead", async () => {
    const bars = Array.from({ length: 40 }, fourBeats);
    const { engine } = await renderScroll(songOf(trackOf(bars)), 400);

    expect(document.querySelectorAll(".scroll-bar").length).toBeLessThan(5);
    expect(document.querySelector('[measure-index="0"]')).not.toBeNull();

    engine.seek(60_000);

    expect(document.querySelector('[measure-index="30"]')).not.toBeNull();
    expect(document.querySelector('[measure-index="0"]')).toBeNull();
  });

  it("applies note classes to drawn and later drawn notes", async () => {
    const bars = Array.from({ length: 40 }, fourBeats);
    const { engine } = await renderScroll(songOf(trackOf(bars)), 400);
    const ref = { measureIndex: 0, voiceIndex: 0, beatIndex: 0, string: 0 };
    engine.setNoteClasses(ref, ["hit"]);
    engine.setNoteClasses({ ...ref, measureIndex: 30 }, ["hit"]);

    expect(document.querySelectorAll(".hit")).toHaveLength(1);

    engine.seek(60_000);

    expect(document.querySelectorAll(".hit")).toHaveLength(1);
    engine.clearNoteClasses();
    expect(document.querySelectorAll(".hit")).toHaveLength(0);
  });

  it("restores the page layout and the original DOM", async () => {
    const { target, render, engine } = await renderScroll(
      songOf(trackOf([fourBeats()])),
    );
    render("page");

    expect(document.querySelector("[data-sunett-scroll-stage]")).toBeNull();
    expect(target.querySelectorAll(".tab-note")).toHaveLength(4);

    render("scroll");
    engine.dispose();

    expect(document.body.firstElementChild?.children).toHaveLength(1);
    expect(target.parentElement).toBe(document.body.firstElementChild);
  });

  it("starts rhythm stems below the notes on the lowest string", async () => {
    await renderScroll(songOf(trackOf([[quarter(0)]])));
    const background = document.querySelector(".tab-note-bg")!;
    const noteBottom =
      Number(background.getAttribute("y")) +
      Number(background.getAttribute("height"));
    const stem = document.querySelector(".measure-rhythm path")!;

    expect(
      Number(/M \S+ (\S+)/.exec(stem.getAttribute("d")!)?.[1]),
    ).toBeGreaterThan(noteBottom);
  });

  it("shrinks close notes on one string but not on different strings", async () => {
    await renderScroll(
      songOf(trackOf([[quarter(0), quarter(0), quarter(1), quarter(2)]])),
      20,
    );
    const sizes = notes().map((note) =>
      Number(note.querySelector("text")?.getAttribute("font-size")),
    );

    expect(sizes[0]).toBeLessThan(sizes[2]);
    expect(sizes[2]).toBe(sizes[3]);
  });
});

describe("scroll motion", () => {
  const animation = () => ({
    cancel: jest.fn(),
    currentTime: 0,
    startTime: null as number | null,
    playbackRate: 1,
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
    Reflect.deleteProperty(document, "timeline");
  });

  it("animates while playing and stops exactly where playback pauses", async () => {
    const running = animation();
    HTMLElement.prototype.animate = jest.fn(() => running) as never;
    Object.defineProperty(document, "timeline", {
      configurable: true,
      value: { currentTime: 5000 },
    });
    const { engine } = await renderScroll(
      songOf(trackOf([fourBeats(), fourBeats()])),
    );
    const start = stripX();
    engine.seek(1000);
    engine.setPlaybackRate(0.5);
    engine.play();

    expect(running.playbackRate).toBe(0.5);
    expect(running.startTime).toBe(3000);

    engine.pause();

    expect(running.cancel).toHaveBeenCalled();
    expect(start - stripX()).toBeCloseTo(SPEED);
    engine.dispose();
  });
});

describe("resolveScrollSpeed", () => {
  const beatsEvery = (gapMs: number) =>
    Array.from({ length: 50 }, (_, index) => ({
      startMs: index * gapMs,
      beat: quarter(0),
    })) as never;
  const speed = (gapMs: number, widthAhead = 1100) =>
    resolveScrollSpeed({ beats: beatsEvery(gapMs), noteWidth: 40, widthAhead });

  it("stays comfortable for slow songs and speeds up for close notes", () => {
    expect(speed(1000)).toBe(ScrollLayoutConstants.COMFORTABLE_SPEED);
    expect(speed(100)).toBe(400);
    expect(speed(10)).toBe(ScrollLayoutConstants.MAX_SPEED);
  });

  it("keeps enough time visible on a narrow screen", () => {
    expect(speed(10, 300)).toBe(250);
    expect(speed(1000, 300)).toBe(200);
  });
});
