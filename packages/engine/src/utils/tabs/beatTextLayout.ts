import type { Beat } from "../../types/beats/beat";
import type { Measure } from "../../types/measure";
import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";

export type BeatTextItem = { value: string; x: number };

export type BeatTextLine = BeatTextItem & { row: number };

export type BeatTextBounds = {
  left: number;
  right: number;
  fontSize: number;
};

export function layoutBeatText(
  items: BeatTextItem[],
  bounds: BeatTextBounds,
): BeatTextLine[] {
  const glyphWidth = bounds.fontSize * constants.BEAT_TEXT_GLYPH_WIDTH_RATIO;
  const rowEnds: number[] = [];

  return items.flatMap(({ value, x }) => {
    const longestLine = Math.min(
      value.length * glyphWidth,
      bounds.right - bounds.left,
    );
    const startX = Math.max(
      bounds.left,
      Math.min(x, bounds.right - longestLine),
    );
    const lines = wrapText(value, bounds.right - startX, glyphWidth).reverse();
    const endX =
      startX + Math.max(...lines.map((line) => line.length)) * glyphWidth;

    let row = 0;
    while (
      lines.some((_, index) => (rowEnds[row + index] ?? -Infinity) > startX)
    ) {
      row += 1;
    }
    return lines.map((line, index) => {
      rowEnds[row + index] = endX + glyphWidth;
      return { value: line, x: startX, row: row + index };
    });
  });
}

export function measureTextRows(
  measure: Measure,
  width: number,
  fontSize: number,
): number {
  const texts = new Set(
    measure.voices.flatMap((voice) => voice.beats.map(beatText)),
  );
  const items = Array.from(texts)
    .filter(Boolean)
    .map((value) => ({ value, x: 0 }));
  const right = width - constants.MEASURE_CONTENT_PADDING_END;
  const lines = layoutBeatText(items, { left: 0, right, fontSize });
  return Math.max(0, ...lines.map(({ row }) => row + 1));
}

export function beatText(beat: Beat): string {
  return beat.text?.trim().replace(/\s+/g, " ") ?? "";
}

function wrapText(
  value: string,
  maxWidth: number,
  glyphWidth: number,
): string[] {
  if (maxWidth <= 0 || glyphWidth <= 0) {
    return [value];
  }

  const maxChars = Math.max(1, Math.floor(maxWidth / glyphWidth + 1e-6));
  const lines: string[] = [];
  let current = "";
  value.split(" ").forEach((word) => {
    if (current && current.length + 1 + word.length > maxChars) {
      lines.push(current);
      current = word;
      return;
    }
    current = current ? `${current} ${word}` : word;
  });
  return [...lines, current];
}
