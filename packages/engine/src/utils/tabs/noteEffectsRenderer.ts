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
import { renderArticulations } from "./noteEffects/articulationRenderer";
import { renderBeatVibrato } from "./noteEffects/beatTechniqueRenderer";
import { renderCrossMeasureLinks } from "./noteEffects/crossMeasureLinks";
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
  renderArticulations(request);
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
  renderCrossMeasureLinks(request);
  renderOutgoingRowTies(request);
}
