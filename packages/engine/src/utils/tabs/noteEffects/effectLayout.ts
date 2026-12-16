import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type {
  EffectBeat,
  PositionedNote,
} from "../../../types/UI/noteEffectsRender";
import type { Point } from "../../../types/UI/point";

export function collectEffectBeats(notes: PositionedNote[]): EffectBeat[] {
  const beats: EffectBeat[] = [];

  notes.forEach((note) => {
    const { context } = note;
    const existing = beats.find((beat) => {
      return (
        beat.voiceIndex === context.voiceIndex &&
        beat.beatIndex === context.beatIndex
      );
    });

    if (existing) {
      existing.notes.push(note);
      return;
    }

    beats.push({
      voiceIndex: context.voiceIndex,
      beatIndex: context.beatIndex,
      x: context.x,
      width: note.width,
      notes: [note],
    });
  });

  return beats.sort((left, right) => {
    return (
      left.voiceIndex - right.voiceIndex || left.beatIndex - right.beatIndex
    );
  });
}

export function findNextNote(
  notes: PositionedNote[],
  currentIndex: number,
): PositionedNote | undefined {
  const current = notes[currentIndex].context;
  return notes.slice(currentIndex + 1).find(({ context }) => {
    return (
      context.voiceIndex === current.voiceIndex &&
      context.beatIndex === current.beatIndex + 1 &&
      context.note.string === current.note.string
    );
  });
}

export function findPreviousNote(
  notes: PositionedNote[],
  currentIndex: number,
): PositionedNote | undefined {
  const current = notes[currentIndex].context;
  return notes
    .slice(0, currentIndex)
    .reverse()
    .find(({ context }) => {
      return (
        context.voiceIndex === current.voiceIndex &&
        context.beatIndex === current.beatIndex - 1 &&
        context.note.string === current.note.string
      );
    });
}

export function findPreviousMeasureNote(
  notes: PositionedNote[],
  current: PositionedNote,
): PositionedNote | undefined {
  return notes
    .slice()
    .reverse()
    .find(({ context }) => {
      return (
        context.voiceIndex === current.context.voiceIndex &&
        context.note.string === current.context.note.string
      );
    });
}

export function noteEdgeX(
  note: PositionedNote,
  direction: -1 | 1,
  gap = constants.NOTE_EFFECT_NOTE_GAP,
): number {
  return (
    note.context.x +
    direction * ((note.labelVisible === false ? 0 : note.glyphWidth / 2) + gap)
  );
}

export function noteCurveDirection(
  notes: PositionedNote[],
  current: PositionedNote,
): -1 | 1 {
  const beatNotes = notes.filter(({ context }) => {
    return (
      context.voiceIndex === current.context.voiceIndex &&
      context.beatIndex === current.context.beatIndex
    );
  });
  const topY = Math.min(...beatNotes.map(({ context }) => context.y));
  return current.context.y === topY ? -1 : 1;
}

export function noteCurveAnchor(
  note: PositionedNote,
  direction: -1 | 1,
): Point {
  return {
    x: note.context.x,
    y:
      note.context.y +
      direction * (note.glyphHeight / 2 + constants.NOTE_EFFECT_NOTE_GAP),
  };
}

export function slurControlY(
  start: Point,
  end: Point,
  direction: -1 | 1,
  height: number = constants.NOTE_EFFECT_SLUR_HEIGHT,
): number {
  const edge = direction < 0 ? Math.min : Math.max;
  return edge(start.y, end.y) + direction * height;
}

export function isLastVoiceBeat({ context }: PositionedNote): boolean {
  const { beats } = context.measure.voices[context.voiceIndex];
  return context.beatIndex === beats.length - 1;
}
