import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { ThemeVariables, themeVar } from "../../../theme/variables";
import type { Note } from "../../../types/note";
import type {
  EffectRenderState,
  NoteEffectsRenderRequest,
} from "../../../types/UI/noteEffectsRender";
import { createSvgElement } from "../svg";
import { articulationOffset, beatArticulations } from "./articulations";
import type { Articulation } from "./articulations";
import { collectEffectBeats } from "./effectLayout";
import {
  createEffectGroup,
  createEffectText,
  createMutedEffectPath,
} from "./effectSvg";

export function renderArticulations(request: NoteEffectsRenderRequest) {
  collectEffectBeats(request.notes).forEach(({ notes }) => {
    const { beat } = notes[0].context;
    beatArticulations(beat).forEach((articulation, index) => {
      const entry =
        notes.find(({ context }) =>
          hasArticulation(context.note, articulation),
        ) ?? notes[0];
      const state: EffectRenderState = {
        parent: request.parent,
        entry,
        classPrefix: request.classPrefix,
      };
      const group = createEffectGroup(state, articulation);
      const y = request.staffTop - articulationOffset(index);
      appendArticulation(group, state, articulation, y);
      request.parent.append(group);
    });
  });
}

function hasArticulation(note: Note, articulation: Articulation): boolean {
  const { effect } = note;
  switch (articulation) {
    case "staccato":
      return effect.staccato;
    case "accent":
      return effect.accentuated_note || effect.heavy_accentuated_note;
    case "trill":
      return Boolean(effect.trill);
    case "pick-stroke":
      return true;
  }
}

function appendArticulation(
  group: SVGGElement,
  state: EffectRenderState,
  articulation: Articulation,
  y: number,
) {
  const { note, beat, x } = state.entry.context;
  switch (articulation) {
    case "staccato":
      group.append(createStaccatoDot(x, y));
      break;
    case "accent":
      group.append(
        createEffectText(
          state,
          note.effect.heavy_accentuated_note ? "^" : ">",
          x,
          y,
        ),
      );
      break;
    case "trill":
      group.setAttribute("data-trill-fret", `${note.effect.trill?.fret}`);
      group.append(createEffectText(state, "tr", x, y));
      break;
    case "pick-stroke":
      group.setAttribute("data-direction", beat.effect.pick_stroke);
      group.append(createPickStroke(x, y, beat.effect.pick_stroke === "Down"));
      break;
  }
}

function createStaccatoDot(x: number, y: number): SVGCircleElement {
  const circle = createSvgElement("circle");
  circle.setAttribute("cx", `${x}`);
  circle.setAttribute("cy", `${y}`);
  circle.setAttribute("r", `${constants.NOTE_EFFECT_DOT_RADIUS}`);
  circle.setAttribute("fill", themeVar(ThemeVariables.COLOR_MUTED));
  circle.setAttribute("stroke", "none");
  return circle;
}

function createPickStroke(x: number, y: number, down: boolean): SVGPathElement {
  const half = constants.PICK_STROKE_SIZE / 2;
  const [left, right, top, bottom] = [x - half, x + half, y - half, y + half];
  return createMutedEffectPath(
    down
      ? `M ${left} ${bottom} V ${top} H ${right} V ${bottom} M ${left} ${top + 1} H ${right}`
      : `M ${left + 1} ${top} L ${x} ${bottom} L ${right - 1} ${top}`,
  );
}
