import { HarmonicWords, SlideWords } from "../../constants/noteWords";
import type { Note } from "../../types/note";
import type { GraceEffect } from "../../types/notes/effects/grace";
import { bendWord } from "./bendWord";

export function noteEffectWords({ kind, effect }: Note): string[] {
  const { bend, grace, harmonic, trill } = effect;
  return [
    grace ? graceWord(grace) : "",
    kind === "Tie" ? "held" : "",
    effect.ghost_note ? "ghost note" : "",
    harmonic ? HarmonicWords[harmonic.kind] : "",
    bendWord(bend),
    ...effect.slides.map((slide) => SlideWords[slide]),
    effect.hammer ? "hammer-on or pull-off to the next note" : "",
    trill ? `trill with fret ${trill.fret}` : "",
    effect.tremolo_picking ? "tremolo picking" : "",
    effect.vibrato ? "vibrato" : "",
    effect.palm_mute ? "palm mute" : "",
    effect.let_ring ? "let ring" : "",
    effect.staccato ? "staccato" : "",
    effect.accentuated_note || effect.heavy_accentuated_note ? "accent" : "",
  ];
}

function graceWord({ fret, is_dead }: GraceEffect): string {
  return is_dead ? "muted grace note first" : `grace note fret ${fret} first`;
}
