import type { SlapEffect } from "../types/beats/slap";
import type { HarmonicEffect } from "../types/notes/effects/harmonic";
import type { SlideType } from "../types/notes/effects/slide";

export const DurationWords: Record<number, string> = {
  1: "whole",
  2: "half",
  4: "quarter",
  8: "eighth",
  16: "sixteenth",
  32: "thirty-second",
  64: "sixty-fourth",
};

export const SlideWords: Record<keyof typeof SlideType, string> = {
  None: "",
  IntoFromAbove: "slide in from above",
  IntoFromBelow: "slide in from below",
  ShiftSlideTo: "slide to the next note",
  LegatoSlideTo: "slide to the next note",
  OutDownwards: "slide out downwards",
  OutUpWards: "slide out upwards",
};

export const HarmonicWords: Record<HarmonicEffect["kind"], string> = {
  Natural: "natural harmonic",
  Artificial: "artificial harmonic",
  Tapped: "tapped harmonic",
  Pinch: "pinch harmonic",
  Semi: "semi harmonic",
};

export const SlapWords: Record<keyof typeof SlapEffect, string> = {
  None: "",
  Tapping: "tapped",
  Slapping: "slapped",
  Popping: "popped",
};
