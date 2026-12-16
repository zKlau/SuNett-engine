import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { ThemeVariables, themeVar } from "../../../theme/variables";
import type { Duration } from "../../../types/duration";
import { createSvgElement } from "../svg";

export function createRhythmPath(
  data: string,
  className: string,
  width = constants.NOTE_EFFECT_STROKE_WIDTH,
): SVGPathElement {
  const path = createSvgElement("path");
  path.setAttribute("class", className);
  path.setAttribute("d", data);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", themeVar(ThemeVariables.COLOR_MUTED));
  path.setAttribute("stroke-width", `${width}`);
  path.setAttribute("stroke-linecap", "butt");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("vector-effect", "non-scaling-stroke");
  return path;
}

export function createFlagPath(
  x: number,
  y: number,
  scale = 1,
): SVGPathElement {
  const width = constants.RHYTHM_FLAG_WIDTH * scale;
  const height = constants.RHYTHM_FLAG_HEIGHT * scale;
  const path = createSvgElement("path");
  path.setAttribute("class", "rhythm-flag");
  path.setAttribute(
    "d",
    [
      `M ${x} ${y}`,
      `C ${x + width * 0.2} ${y - height * 0.4} ${x + width * 1.3} ${y - height * 0.5} ${x + width * 0.75} ${y - height}`,
      `C ${x + width * 0.9} ${y - height * 0.6} ${x + width * 0.3} ${y - height * 0.6} ${x} ${y - height * 0.4}`,
      "Z",
    ].join(" "),
  );
  path.setAttribute("fill", themeVar(ThemeVariables.COLOR_MUTED));
  path.setAttribute("stroke", "none");
  return path;
}

export function appendRhythmDots(
  parent: SVGGElement,
  duration: Duration,
  x: number,
  y: number,
) {
  const count = duration.double_dotted ? 2 : Number(duration.dotted);
  for (let index = 0; index < count; index += 1) {
    parent.append(createRhythmDot(x + index * constants.RHYTHM_DOT_OFFSET, y));
  }
}

function createRhythmDot(x: number, y: number): SVGCircleElement {
  const dot = createSvgElement("circle");
  dot.setAttribute("class", "rhythm-dot");
  dot.setAttribute("cx", `${x}`);
  dot.setAttribute("cy", `${y}`);
  dot.setAttribute("r", `${constants.RHYTHM_DOT_RADIUS}`);
  dot.setAttribute("fill", themeVar(ThemeVariables.COLOR_MUTED));
  return dot;
}
