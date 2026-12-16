import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import type { Measure } from "../../types/measure";
import type { MeasureNotationRequest } from "../../types/UI/measureNotationRender";
import { beatText, layoutBeatText } from "./beatTextLayout";
import type { BeatTextItem } from "./beatTextLayout";
import { createSvgElement } from "./svg";
import { applyMutedText } from "./svgDefaults";

export function renderBeatText(request: MeasureNotationRequest) {
  const { bounds } = request;
  const items = collectTextItems(request);
  if (items.length === 0) {
    return;
  }

  const fontSize = request.labelFontSize ?? constants.BEAT_TEXT_FONT_SIZE;
  const measureRight = bounds.x + bounds.width;
  const right = hasBeatText(request.nextMeasure)
    ? measureRight
    : (request.rowRightX ?? measureRight);
  const baseY =
    bounds.y +
    constants.MEASURE_TOP_PADDING -
    (request.textOffset ?? constants.BEAT_TEXT_OFFSET);

  const lines = layoutBeatText(items, {
    left: bounds.x,
    right: right - constants.MEASURE_CONTENT_PADDING_END,
    fontSize,
  });
  const lineHeight = fontSize * constants.BEAT_TEXT_LINE_HEIGHT_RATIO;
  const lastRow = Math.max(...lines.map(({ row }) => row));
  const bottomY = Math.max(baseY, fontSize + lastRow * lineHeight);
  lines.forEach(({ value, x, row }) => {
    const text = createSvgElement("text");
    text.setAttribute("class", "beat-text");
    text.setAttribute("x", `${x}`);
    text.setAttribute("y", `${bottomY - row * lineHeight}`);
    applyMutedText(text);
    text.setAttribute("text-anchor", "start");
    text.textContent = value;
    request.parent.append(text);
  });
}

function collectTextItems(request: MeasureNotationRequest): BeatTextItem[] {
  const { measure } = request.measureContext;
  const items: BeatTextItem[] = [];
  request.beatLayouts.forEach((layout) => {
    const beat = measure.voices[layout.voiceIndex]?.beats[layout.beatIndex];
    const value = beat ? beatText(beat) : "";
    if (value && !items.some((item) => item.value === value)) {
      items.push({ value, x: layout.x - constants.BEAT_TEXT_LEAD });
    }
  });
  return items.sort((left, right) => left.x - right.x);
}

function hasBeatText(measure: Measure | undefined): boolean {
  return Boolean(
    measure?.voices.some((voice) =>
      voice.beats.some((beat) => beat.text?.trim()),
    ),
  );
}
