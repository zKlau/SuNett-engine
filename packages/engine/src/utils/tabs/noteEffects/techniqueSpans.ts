import type { HarmonicEffect } from "../../../types/notes/effects/harmonic";
import type { SpanRenderConfig } from "../../../types/UI/noteEffectsRender";

export const TechniqueSpans: SpanRenderConfig[] = [
  {
    effect: "palm-mute",
    label: "P. M.",
    active: (note) => Boolean(note.effect?.palm_mute),
    lineOnSingle: false,
  },
  {
    effect: "let-ring",
    label: "let ring",
    active: (note) => Boolean(note.effect?.let_ring),
    lineOnSingle: true,
  },
  harmonicSpan("Natural", "Harm."),
  harmonicSpan("Artificial", "A. H."),
  harmonicSpan("Tapped", "T. H."),
  harmonicSpan("Pinch", "P. H."),
  harmonicSpan("Semi", "S. H."),
];

function harmonicSpan(
  kind: HarmonicEffect["kind"],
  label: string,
): SpanRenderConfig {
  return {
    effect: "harmonic-label",
    label,
    active: (note) => note.effect?.harmonic?.kind === kind,
    lineOnSingle: false,
  };
}
