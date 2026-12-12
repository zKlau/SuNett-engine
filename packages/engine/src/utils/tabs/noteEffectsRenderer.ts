import { ThemeVariables, themeVar } from "../../theme/variables";
import type {
  EffectRenderState,
  NoteEffectsRenderRequest,
} from "../../types/UI/noteEffectsRender";
import { createSvgElement } from "./svg";
import {
  findNextNote,
  findPreviousMeasureNote,
  findPreviousNote,
} from "./noteEffects/effectLayout";
import {
  renderBeatStaccato,
  renderBeatVibrato,
} from "./noteEffects/beatTechniqueRenderer";
import { renderBend } from "./noteEffects/bendRenderer";
import { layoutBends } from "./noteEffects/bendLayout";
import {
  renderHammer,
  renderHammerPhrases,
} from "./noteEffects/hammerRenderer";
import { renderNoteSymbols } from "./noteEffects/noteSymbolRenderer";
import {
  renderLegatoSlideSlurs,
  renderSlides,
} from "./noteEffects/slideRenderer";
import { renderTechniqueSpans } from "./noteEffects/techniqueSpanRenderer";
import { renderOutgoingRowTies, renderTie } from "./noteEffects/tieRenderer";

export function renderNoteEffects(request: NoteEffectsRenderRequest) {
  // Composite touching strokes together before fading them. Applying opacity
  // to each piece separately would brighten the shared pixels at their tips.
  const layer = createSvgElement("g");
  layer.setAttribute("class", `${request.classPrefix}-effects`);
  layer.setAttribute("opacity", themeVar(ThemeVariables.EFFECT_OPACITY));
  renderEffectsIntoLayer({ ...request, parent: layer });
  if (layer.hasChildNodes()) {
    request.parent.append(layer);
  }
}

function renderEffectsIntoLayer(request: NoteEffectsRenderRequest) {
  layoutBends(request);
  renderTechniqueSpans(request);
  renderBeatStaccato(request);
  renderLegatoSlideSlurs(request);
  const phraseHammerSources = renderHammerPhrases(request);

  request.notes.forEach((entry, index) => {
    if (!entry.context.note.effect) {
      return;
    }

    const state: EffectRenderState = {
      parent: request.parent,
      entry,
      next: findNextNote(request.notes, index),
      classPrefix: request.classPrefix,
    };
    const previous =
      findPreviousNote(request.notes, index) ??
      findPreviousMeasureNote(request.previousNotes ?? [], entry);

    if (!phraseHammerSources.has(entry)) {
      renderHammer(state, request.notes);
    }
    renderTie(state, previous, request);
    const bendOrigin =
      entry.context.note.kind === "Tie" && previous?.deferBend
        ? previous
        : undefined;
    renderBend(state, bendOrigin);
    renderNoteSymbols(state);
    renderSlides(state, request);
  });
  renderBeatVibrato(request);
  renderOutgoingRowTies(request);
}
