import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import { ThemeVariables, themeVar } from "../../theme/variables";
import type { MeasureBounds } from "../../types/UI/measureBounds";
import type { MeasureHeading } from "../../types/UI/measureHeading";
import { createSvgElement } from "./svg";
import { applyMutedText } from "./svgDefaults";

export function renderMeasureHeading(
  parent: SVGGElement,
  bounds: MeasureBounds,
  heading: MeasureHeading,
  offset: number,
) {
  const fontSize = constants.SECTION_MARKER_FONT_SIZE;
  const y = Math.max(
    fontSize / 2,
    bounds.y + constants.MEASURE_TOP_PADDING - offset,
  );
  let { x } = bounds;

  if (heading.section) {
    const section = createHeadingText("section-marker", heading.section, x, y);
    section.setAttribute("fill", themeVar(ThemeVariables.COLOR_NOTE_FG));
    section.setAttribute("font-size", `${fontSize}`);
    section.setAttribute("font-style", "italic");
    section.setAttribute("font-weight", "600");
    parent.append(section);
    x +=
      heading.section.length *
        fontSize *
        constants.BEAT_TEXT_GLYPH_WIDTH_RATIO +
      constants.SECTION_MARKER_GAP;
  }
  if (heading.tempo) {
    parent.append(
      createHeadingText(
        "tempo",
        `${Number(heading.tempo.toFixed(2))} BPM`,
        x,
        y,
      ),
    );
  }
}

function createHeadingText(
  className: string,
  value: string,
  x: number,
  y: number,
): SVGTextElement {
  const text = createSvgElement("text");
  text.setAttribute("class", className);
  applyMutedText(text);
  text.setAttribute("x", `${x}`);
  text.setAttribute("y", `${y}`);
  text.textContent = value;
  return text;
}
