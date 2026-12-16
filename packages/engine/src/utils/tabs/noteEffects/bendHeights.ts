import { BravuraNotationGlyphs } from "../../../constants/notationGlyphPaths";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { BendEffect } from "../../../types/notes/effects/bend";
import { effectFontSize } from "./effectSvg";

const POINTS_PER_TONE = 4;
const VALUE_PER_TONE = 100;

export const bendArrowHeight =
  BravuraNotationGlyphs.BEND_ARROW_UP.height *
  constants.NOTE_EFFECT_BEND_ARROW_SCALE;

export const bendLabelOffset =
  bendArrowHeight + constants.NOTE_EFFECT_BEND_LABEL_GAP;

export function isVisibleBend(bend?: BendEffect): bend is BendEffect {
  return Boolean(bend && bend.kind !== "None");
}

export function bendTones(bend: BendEffect): number[] {
  if (!bend.points.length) {
    return tonesFromKind(bend);
  }

  const unit = POINTS_PER_TONE * (bend.semitone_length || 1);
  const tones = [bend.points[0].value / unit];
  let direction = 0;
  for (const point of bend.points.slice(1)) {
    const tone = point.value / unit;
    const delta = tone - tones[tones.length - 1];
    if (Math.abs(delta) < constants.NOTE_EFFECT_BEND_POINT_EPSILON) {
      direction = 0;
      continue;
    }
    if (direction === Math.sign(delta)) {
      tones.pop();
    }
    tones.push(tone);
    direction = Math.sign(delta);
  }
  return tones;
}

export function bendHeights(tones: number[]): number[] {
  const step = constants.NOTE_EFFECT_BEND_MIN_STEP;
  const heights = [toneHeight(tones[0])];
  for (let index = 1; index < tones.length; index += 1) {
    const previous = heights[index - 1];
    const target = toneHeight(tones[index]);
    if (target === 0 || previous === 0) {
      heights.push(target);
    } else if (tones[index] > tones[index - 1]) {
      heights.push(Math.max(target, previous + step));
    } else {
      heights.push(Math.min(target, previous - step));
    }
  }
  return heights;
}

export function bendExtent(bend: BendEffect, noteFontSize: number): number {
  const peak = Math.max(0, ...bendHeights(bendTones(bend)));
  return peak > 0
    ? peak + bendLabelOffset + effectFontSize(noteFontSize) / 2
    : 0;
}

function toneHeight(tone: number): number {
  if (Math.abs(tone) < constants.NOTE_EFFECT_BEND_POINT_EPSILON) {
    return 0;
  }
  const height =
    constants.NOTE_EFFECT_BEND_BASE_HEIGHT +
    constants.NOTE_EFFECT_BEND_TONE_HEIGHT *
      Math.min(Math.abs(tone), constants.NOTE_EFFECT_BEND_MAX_TONES);
  return Math.sign(tone) * height;
}

function tonesFromKind(bend: BendEffect): number[] {
  const peak = Math.abs(bend.value || VALUE_PER_TONE) / VALUE_PER_TONE;
  switch (bend.kind) {
    case "Prebend":
      return [peak];
    case "PrebendRelease":
    case "ReleaseDown":
    case "ReleaseUp":
      return [peak, 0];
    case "BendRelease":
      return [0, peak, 0];
    case "BendReleaseBend":
      return [0, peak, 0, peak];
    default:
      return [0, peak];
  }
}
