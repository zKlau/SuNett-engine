import type { BendEffect } from "../../types/notes/effects/bend";
import { bendTones, isVisibleBend } from "../tabs/noteEffects/bendHeights";

const QUARTERS_PER_TONE = 4;
const BEND_SIZES = [
  "",
  "a quarter tone",
  "a half tone",
  "three quarters of a tone",
  "a full tone",
];

export function bendWord(bend?: BendEffect): string {
  if (!isVisibleBend(bend)) {
    return "";
  }
  const tones = Math.max(...bendTones(bend).map(Math.abs));
  const quarters = Math.max(1, Math.round(tones * QUARTERS_PER_TONE));
  return `bend ${BEND_SIZES[quarters] ?? `${quarters / QUARTERS_PER_TONE} tones`}`;
}
