import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import type {
  RhythmBeat,
  RhythmRenderRequest,
} from "../../types/UI/rhythmRender";
import { voiceBeatLengths } from "../timing/beatLengths";
import { renderRest } from "./rhythm/restRenderer";
import { renderBeamGroups } from "./rhythm/rhythmBeamsRenderer";
import { renderTuplets } from "./rhythm/rhythmTupletsRenderer";
import { renderGraceStem, renderStem } from "./rhythm/stemRenderer";
import type { StemLane } from "./rhythm/stemRenderer";
import { rhythmBaselineOffset, rhythmVoices } from "./rhythm/voiceLanes";

export function renderRhythm(request: RhythmRenderRequest) {
  const { parent, measure, staffTop, staffBottom } = request;
  const stemLength = request.stemLength ?? constants.RHYTHM_STEM_LENGTH;
  const lanes = rhythmVoices(measure);
  const staffCenter = (staffTop + staffBottom) / 2;
  const restPositions = new Set<number>();

  measure.voices.forEach((_, voiceIndex) => {
    const beats = rhythmBeats(request, voiceIndex);
    const baseline =
      staffBottom +
      (request.drop ?? 0) +
      rhythmBaselineOffset(lanes.indexOf(voiceIndex), stemLength);
    const lane: StemLane = {
      top: Math.min(
        baseline,
        baseline - stemLength + constants.RHYTHM_STEM_START_OFFSET,
      ),
      baseline,
    };

    beats.forEach((entry) => {
      const { beat, layout } = entry;
      if (beat.status === "Rest") {
        const hidden =
          restPositions.has(layout.x) ||
          soundsInOtherVoice(request, voiceIndex, layout.x);
        if (!hidden) {
          restPositions.add(layout.x);
          renderRest(parent, beat, layout.x, staffCenter);
        }
      } else if (layout.grace) {
        renderGraceStem(parent, entry, lane.top);
      } else if (beat.status === "Normal") {
        renderStem(parent, entry, lane);
      }
    });

    const written = beats.filter(({ layout }) => !layout.grace);
    renderBeamGroups(parent, measure, written, baseline);
    renderTuplets(parent, written, baseline);
  });
}

function rhythmBeats(
  request: RhythmRenderRequest,
  voiceIndex: number,
): RhythmBeat[] {
  const voice = request.measure.voices[voiceIndex];
  let cursor = 0;
  const timings = voiceBeatLengths(request.measure, voice).map(({ length }) => {
    const start = cursor;
    cursor += length;
    return { start, length };
  });
  return request.beatLayouts.flatMap((layout) => {
    const beat = voice.beats[layout.beatIndex];
    return layout.voiceIndex === voiceIndex && beat
      ? [{ beat, layout, ...timings[layout.beatIndex] }]
      : [];
  });
}

function soundsInOtherVoice(
  request: RhythmRenderRequest,
  voiceIndex: number,
  x: number,
): boolean {
  return request.beatLayouts.some(
    (layout) =>
      layout.voiceIndex !== voiceIndex &&
      layout.x === x &&
      request.measure.voices[layout.voiceIndex]?.beats[layout.beatIndex]
        ?.status === "Normal",
  );
}
