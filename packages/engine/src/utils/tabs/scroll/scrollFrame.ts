import { ScrollLayoutConstants } from "../../../constants/scrollLayoutConstants";
import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import { ThemeVariables, themeVar } from "../../../theme/variables";
import type { RenderPass } from "../../../types/UI/renderPass";
import { renderStringLines, renderTuningLabels } from "../measureFrameRenderer";
import { createSvgElement } from "../svg";
import {
  clearSvg,
  renderNoteStyles,
  renderTabBackground,
  resizeSvg,
} from "../svgFrame";

export type ScrollFrameInput = {
  svg: SVGSVGElement;
  pass: RenderPass;
  tuningLabels: string[];
  width: number;
  height: number;
  playheadX: number;
};

export function renderScrollFrame(input: ScrollFrameInput): void {
  const { svg, pass, tuningLabels, width, height } = input;
  const { layout } = pass;
  const bounds = {
    x: 0,
    y: layout.paddingY,
    width,
    height: layout.measureHeight,
    stringSpacing: layout.stringSpacing,
    isLastMeasure: false,
  };

  clearSvg(svg);
  resizeSvg(svg, width, height);
  renderTabBackground(svg, width, height);
  renderNoteStyles(svg, pass.config);

  const frame = createSvgElement("g");
  frame.setAttribute("class", "scroll-frame");
  renderStringLines(frame, bounds, layout.stringCount, pass.stringByIndex);
  renderLabelBackgrounds(frame, pass, tuningLabels);
  renderTuningLabels(
    frame,
    {
      ...bounds,
      x: ScrollLayoutConstants.TUNING_LABEL_X + constants.TUNING_LABEL_OFFSET,
    },
    tuningLabels,
    layout.stringCount,
  );
  renderPlayhead(frame, pass, input.playheadX);
  svg.append(frame);
}

function renderLabelBackgrounds(
  parent: SVGGElement,
  { layout }: RenderPass,
  tuningLabels: string[],
): void {
  const { TUNING_LABEL_X, TUNING_LABEL_WIDTH } = ScrollLayoutConstants;
  const height = layout.stringSpacing / 2;
  tuningLabels.forEach((_, stringIndex) => {
    const background = createSvgElement("rect");
    background.setAttribute("class", "tuning-label-bg");
    background.setAttribute("fill", themeVar(ThemeVariables.COLOR_NOTE_BG));
    background.setAttribute("x", `${TUNING_LABEL_X - TUNING_LABEL_WIDTH / 2}`);
    background.setAttribute(
      "y",
      `${staffTop(layout.paddingY) + stringIndex * layout.stringSpacing - height / 2}`,
    );
    background.setAttribute("width", `${TUNING_LABEL_WIDTH}`);
    background.setAttribute("height", `${height}`);
    parent.append(background);
  });
}

function renderPlayhead(
  parent: SVGGElement,
  { layout }: RenderPass,
  playheadX: number,
): void {
  const { PLAYHEAD_OVERHANG_RATIO, PLAYHEAD_WIDTH } = ScrollLayoutConstants;
  const staffHeight = (layout.stringCount - 1) * layout.stringSpacing;
  const overhang = layout.stringSpacing * PLAYHEAD_OVERHANG_RATIO;
  const playhead = createSvgElement("rect");
  playhead.setAttribute("class", "scroll-playhead");
  playhead.setAttribute("fill", themeVar(ThemeVariables.COLOR_ACCENT));
  playhead.setAttribute("x", `${playheadX - PLAYHEAD_WIDTH / 2}`);
  playhead.setAttribute("y", `${staffTop(layout.paddingY) - overhang}`);
  playhead.setAttribute("width", `${PLAYHEAD_WIDTH}`);
  playhead.setAttribute("height", `${staffHeight + overhang * 2}`);
  playhead.setAttribute("rx", `${PLAYHEAD_WIDTH / 2}`);
  parent.append(playhead);
}

function staffTop(paddingY: number): number {
  return paddingY + constants.MEASURE_TOP_PADDING;
}
