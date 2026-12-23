import type { Measure } from "../../../types/measure";
import type { MeasureBounds } from "../../../types/UI/measureBounds";
import type { BeatLayout } from "../../../types/UI/noteLayout";
import { voiceBeatLengths } from "../../timing/beatLengths";
import { voiceBeatSpans } from "../../timing/beatTimeline";

const WHOLE_MEASURE = {
  index: 0,
  startMs: 0,
  endMs: 1,
  durationMs: 1,
  beatCount: 1,
  beatDurationMs: 1,
};

export function timedBeatLayouts(
  measure: Measure,
  bounds: MeasureBounds,
  timeLead: number,
): BeatLayout[] {
  const startX = bounds.x + timeLead;
  return voiceBeatSpans(measure, WHOLE_MEASURE).flatMap((spans, voiceIndex) => {
    const lengths = voiceBeatLengths(measure, measure.voices[voiceIndex]);
    return spans.map(({ startMs, endMs }, beatIndex) => ({
      beatIndex,
      voiceIndex,
      x: startX + startMs * bounds.width,
      width: (endMs - startMs) * bounds.width,
      ...(lengths[beatIndex].grace && { grace: true }),
    }));
  });
}
