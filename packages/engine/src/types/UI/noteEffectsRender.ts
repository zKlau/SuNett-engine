import type { NoteRenderContext } from "./noteRenderContext";
import type { Note } from "../note";
import type { Measure } from "../measure";

export type BendLayout = {
  heights: number[];
  startX: number;
  endX: number;
  rightX: number;
  noteX: number;
  noteY: number;
  staffTop: number;
};

export type PositionedNote = {
  context: NoteRenderContext;
  width: number;
  glyphWidth: number;
  glyphHeight: number;
  labelVisible?: boolean;
  displayValue: number;
  deferBend: boolean;
  bendLayout?: BendLayout;
  grace?: boolean;
  tieLayer?: SVGGElement;
};

export type NoteEffectsRenderRequest = {
  parent: SVGGElement;
  notes: PositionedNote[];
  classPrefix: string;
  spans: SpanRenderConfig[];
  spanY: number;
  staffTop: number;
  stringSpacing: number;
  measureStartX: number;
  measureEndX: number;
  previousNotes?: PositionedNote[];
  previousMeasure?: Measure;
  nextMeasure?: Measure;
  nextRowMeasure?: Measure;
};

export type EffectRenderState = {
  parent: SVGGElement;
  entry: PositionedNote;
  next?: PositionedNote;
  classPrefix: string;
};

export type EffectBeat = {
  voiceIndex: number;
  beatIndex: number;
  x: number;
  width: number;
  notes: PositionedNote[];
};

export type EffectSpan = {
  start: EffectBeat;
  end: EffectBeat;
};

export type SpanRenderConfig = {
  effect: "palm-mute" | "let-ring" | "harmonic-label";
  label: string;
  active: (note: Note) => boolean;
  lineOnSingle: boolean;
};
