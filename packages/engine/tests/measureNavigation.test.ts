/**
 * @jest-environment jsdom
 */
import { SunettEngine } from "../src/engine/sunettEngine";
import {
  makeBeat,
  makeDuration,
  makeMeasureFromVoices,
  makeNote,
  makeSong,
  makeTrack,
} from "./fixtures";
import type { Song } from "../src/types/song";

function measure() {
  const notes = [makeNote({ string: 1, value: 3 })];
  return makeMeasureFromVoices([[makeBeat({ notes })]]);
}

function song(): Song {
  const result = makeSong([
    makeTrack(6, [measure(), measure(), measure()]),
    makeTrack(4, [measure()]),
  ]);
  result.measure_headers = [
    { tempo: 120 },
    { tempo: 60 },
  ] as Song["measure_headers"];
  return result;
}

async function setup() {
  const engine = new SunettEngine();
  await engine.loadSong(song());
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const container = document.createElement("div");
  container.append(svg);
  document.body.append(container);
  Object.assign(svg, {
    getScreenCTM: () => ({ inverse: () => ({}) }),
    createSVGPoint: () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return this;
      },
    }),
  });
  engine.render(0, { target: svg, virtualize: false, measuresPerRow: 2 });
  return { engine, svg };
}

beforeAll(() => {
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  });
});

afterEach(() => {
  document.body.innerHTML = "";
});

it("steps from within a bar through tempo changes, clamping at both ends", async () => {
  const { engine, svg } = await setup();
  engine.seek(1800);
  engine.stepMeasure(1);
  expect(engine.getCurrentPosition()).toBe(2000);
  engine.stepMeasure(1);
  expect(engine.getCurrentPosition()).toBe(6000);
  engine.stepMeasure(1);
  expect(engine.getCurrentPosition()).toBe(6000);
  engine.stepMeasure(-1);
  expect(engine.getCurrentPosition()).toBe(2000);
  engine.seekToMeasure(-1);
  expect(engine.getCurrentPosition()).toBe(0);
  engine.stepMeasure(-1);
  expect(engine.getCurrentPosition()).toBe(0);
  engine.render(1, { target: svg });
  engine.stepMeasure(1);
  expect(engine.getCurrentPosition()).toBe(0);
  engine.dispose();
});

it("counts a wrapped measure only once in both directions", async () => {
  const { engine, svg } = await setup();
  const dense = makeMeasureFromVoices([
    Array.from({ length: 32 }, () =>
      makeBeat({
        duration: makeDuration({ value: 32 }),
        notes: [makeNote({ string: 1, value: 12 })],
      }),
    ),
  ]);
  await engine.loadSong(makeSong([makeTrack(6, [dense, measure()])]));
  Object.defineProperty(svg.parentElement, "clientWidth", {
    value: 374,
    configurable: true,
  });
  engine.render(0, { target: svg, wrapMeasures: true, virtualize: false });
  expect(svg.querySelectorAll('[measure-index="0"]').length).toBeGreaterThan(1);
  engine.seek(1750);
  engine.stepMeasure(1);
  expect(engine.getCurrentPosition()).toBe(2000);
  engine.stepMeasure(-1);
  expect(engine.getCurrentPosition()).toBe(0);
  expect(engine.pointAtTime(0)?.x).toBe(
    Number(svg.querySelector(".measure")?.getAttribute("x")),
  );
  engine.dispose();
});

it("shares the opening barline between the marker and pointAtTime across redraws", async () => {
  const { engine, svg } = await setup();
  engine.seekToMeasure(1);
  const x = Number(svg.querySelector('[measure-index="1"]')?.getAttribute("x"));
  const point = engine.pointAtTime(2000);
  expect(point?.x).toBe(x);
  expect(engine.timeAtPoint(x, point!.y)).toBe(2000);
  Object.defineProperty(svg.parentElement, "clientWidth", { value: 600 });
  engine.rerender();
  const newX = Number(
    svg.querySelector('[measure-index="1"]')?.getAttribute("x"),
  );
  expect(engine.getRenderer()?.getCursorGeometry()?.x).toBe(newX);
  expect(engine.pointAtTime(2000)?.x).toBe(newX);
  engine.seek(2050);
  expect(engine.getRenderer()?.getCursorGeometry()?.x).toBeGreaterThan(newX);
  engine.seekToMeasure(1, { barline: false });
  expect(engine.getCurrentPosition()).toBe(2000);
  expect(engine.pointAtTime(2000)!.x).toBeGreaterThan(newX);
  engine.dispose();
});

it("keeps playback running and signals one explicit seek before the position update", async () => {
  const { engine } = await setup();
  const events: string[] = [];
  engine.on("playbackSeeked", ({ positionMs }) =>
    events.push("seek " + positionMs),
  );
  engine.on("playbackPositionChanged", ({ positionMs }) =>
    events.push("position " + positionMs),
  );
  engine.play();
  engine.stepMeasure(1);
  expect(engine.getPlaybackState()).toBe("playing");
  expect(events).toEqual(["seek 2000", "position 2000"]);
  engine.dispose();
});

function pointer(
  target: Element,
  type: string,
  x: number,
  pointerType = "mouse",
  id = 1,
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
  });
  Object.assign(event, { pointerType, pointerId: id, isPrimary: id === 1 });
  target.dispatchEvent(event);
}

it("holds while dragging, ignores other pointers and resumes after release", async () => {
  const { engine, svg } = await setup();
  jest.spyOn(engine, "timeAtPoint").mockImplementation((x) => x);
  engine.enablePlaybackInput({ dragCursor: true });
  engine.play();
  pointer(svg, "pointerdown", 500);
  expect(engine.getPlaybackState()).toBe("paused");
  pointer(svg, "pointermove", 1100);
  pointer(svg, "pointerup", 400, "mouse", 2);
  expect(engine.getCurrentPosition()).toBe(1100);
  pointer(svg, "pointerup", 1100);
  expect(engine.getPlaybackState()).toBe("playing");
  engine.dispose();
});

it("cancels a captured drag on input changes without leaving duplicate click listeners", async () => {
  const { engine, svg } = await setup();
  jest.spyOn(engine, "timeAtPoint").mockImplementation((x) => x);
  engine.seek(300);
  engine.enablePlaybackInput({ dragCursor: true });
  pointer(svg, "pointerdown", 500);
  pointer(svg, "pointermove", 850);
  const onSeek = jest.fn();
  engine.enablePlaybackInput({ onSeek });
  expect(engine.getCurrentPosition()).toBe(300);
  pointer(svg, "pointerdown", 600);
  pointer(svg, "pointerup", 600);
  expect(onSeek.mock.calls).toEqual([[600, false]]);
  engine.dispose();
});

it("leaves touch scrolling alone, supports cancellation and removes the handle", async () => {
  const { engine, svg } = await setup();
  jest.spyOn(engine, "timeAtPoint").mockImplementation((x) => x);
  const onSeek = jest.fn();
  const detach = engine.enablePlaybackInput({ dragCursor: true, onSeek });
  pointer(svg, "pointerdown", 250, "touch");
  pointer(svg, "pointermove", 600, "touch");
  pointer(svg, "pointerup", 600, "touch");
  expect(onSeek).not.toHaveBeenCalled();
  engine.rerender();
  const handle = document.querySelector(".playback-cursor-handle")!;
  pointer(handle, "pointerdown", 250, "touch");
  pointer(svg, "pointermove", 600, "touch");
  pointer(svg, "pointercancel", 600, "touch");
  expect(onSeek.mock.calls).toEqual([
    [0, true],
    [600, true],
    [0, false],
  ]);
  detach();
  expect(document.querySelector(".playback-cursor-handle")).toBeNull();
  engine.dispose();
});
