import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Beat } from "../../../types/beats/beat";

export type Articulation = "staccato" | "accent" | "trill" | "pick-stroke";

export function beatArticulations(beat: Beat): Articulation[] {
  const articulations: Articulation[] = [];
  const effects = beat.notes.flatMap((note) => note.effect ?? []);
  if (effects.some((effect) => effect.staccato)) {
    articulations.push("staccato");
  }
  if (
    effects.some(
      (effect) => effect.accentuated_note || effect.heavy_accentuated_note,
    )
  ) {
    articulations.push("accent");
  }
  if (effects.some((effect) => effect.trill)) {
    articulations.push("trill");
  }
  if (beat.effect?.pick_stroke && beat.effect.pick_stroke !== "None") {
    articulations.push("pick-stroke");
  }
  return articulations;
}

export function articulationOffset(index: number): number {
  return constants.ARTICULATION_OFFSET + index * constants.ARTICULATION_STEP;
}

export function articulationExtent(beat: Beat): number {
  const count = beatArticulations(beat).length;
  return count === 0
    ? 0
    : articulationOffset(count - 1) + constants.ARTICULATION_STEP / 2;
}
