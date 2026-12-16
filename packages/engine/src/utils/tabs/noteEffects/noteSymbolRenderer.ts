import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { ThemeVariables, themeVar } from "../../../theme/variables";
import type { EffectRenderState } from "../../../types/UI/noteEffectsRender";
import { graceLabel } from "../noteRendering/noteElementRenderer";
import { createSvgElement } from "../svg";
import {
  applyEffectPathDefaults,
  createEffectGroup,
  createEffectPath,
  createEffectText,
  createSlurPath,
} from "./effectSvg";

export function renderNoteSymbols(state: EffectRenderState) {
  renderHarmonic(state);
  renderGraceNote(state);
}

function renderHarmonic(state: EffectRenderState) {
  const harmonic = state.entry.context.note.effect.harmonic;
  if (!harmonic) {
    return;
  }

  const { context, glyphWidth } = state.entry;
  const half = constants.NOTE_EFFECT_HARMONIC_SIZE / 2;
  const x = context.x - glyphWidth / 2 - half / 2;
  const group = createEffectGroup(state, "harmonic");
  const diamond = createSvgElement("polygon");
  diamond.setAttribute(
    "points",
    [
      `${x},${context.y - half}`,
      `${x + half},${context.y}`,
      `${x},${context.y + half}`,
      `${x - half},${context.y}`,
    ].join(" "),
  );
  applyEffectPathDefaults(diamond);
  diamond.setAttribute(
    "fill",
    themeVar(
      harmonic.kind === "Natural"
        ? ThemeVariables.COLOR_NOTE_BG
        : ThemeVariables.COLOR_NOTE_FG,
    ),
  );
  group.setAttribute("data-harmonic-kind", harmonic.kind);
  group.append(diamond);
  state.parent.append(group);
}

function renderGraceNote(state: EffectRenderState) {
  const { context, glyphWidth, glyphHeight, grace: isGraceBeat } = state.entry;
  const { grace } = context.note.effect;
  if (!grace || isGraceBeat) {
    return;
  }

  const label = graceLabel(grace);
  const fontSize = context.fontSize * constants.GRACE_NOTE_SCALE;
  const width = label.length * fontSize * constants.NOTE_GLYPH_WIDTH_RATIO + 2;
  const height = glyphHeight * constants.GRACE_NOTE_SCALE;
  const noteLeft = context.x - glyphWidth / 2;
  const x = noteLeft - constants.GRACE_NOTE_GAP - width / 2;
  const { y } = context;

  const group = createEffectGroup(state, "grace");
  group.setAttribute("data-grace-fret", `${grace.fret}`);
  const background = createSvgElement("rect");
  background.setAttribute("x", `${x - width / 2}`);
  background.setAttribute("y", `${y - height / 2}`);
  background.setAttribute("width", `${width}`);
  background.setAttribute("height", `${height}`);
  background.setAttribute("fill", themeVar(ThemeVariables.COLOR_NOTE_BG));
  const text = createEffectText(state, label, x, y);
  text.setAttribute("font-size", `${fontSize}`);
  group.append(background, text);

  if (grace.transition === "Slide") {
    const rise = grace.fret <= context.note.value ? 1 : -1;
    const slope = (rise * constants.NOTE_EFFECT_SLIDE_HEIGHT) / 4;
    group.append(
      createEffectPath(
        `M ${x + width / 2} ${y + slope} L ${noteLeft} ${y - slope}`,
      ),
    );
  } else if (grace.transition !== "None") {
    const top = y - glyphHeight / 2 - 1;
    group.append(
      createSlurPath(
        { x, y: top },
        { x: context.x, y: top },
        top - constants.NOTE_EFFECT_SLUR_HEIGHT,
      ),
    );
  }
  state.parent.append(group);
}
