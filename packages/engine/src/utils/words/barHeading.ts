import type { MeasureContext } from "../../types/UI/measureContext";
import type { MeasureHeading } from "../../types/UI/measureHeading";
import type { Song } from "../../types/song";
import { shouldRenderTimeSignature } from "../tabs/measureContentRenderer";
import { startTempo } from "../tabs/measureHeadings";
import { joinWords } from "./joinWords";

export function barHeading(
  song: Song,
  context: MeasureContext,
  heading: MeasureHeading | undefined,
): string {
  const { header, index } = context;
  return joinWords([
    heading?.section,
    timeWord(song, context),
    tempoWord(index === 0 ? startTempo(song) : heading?.tempo),
    header?.repeat_open ? "repeat starts" : "",
    repeatEndWord(header?.repeat_close ?? 0),
  ]);
}

function timeWord(song: Song, context: MeasureContext): string {
  const { header, measure, index } = context;
  const signature = header?.time_signature ?? measure.time_signature;
  const previous = song.measure_headers[index - 1];
  return signature && shouldRenderTimeSignature(context, index === 0, previous)
    ? `${signature.numerator}/${signature.denominator.value} time`
    : "";
}

function tempoWord(tempo: number | undefined): string {
  return tempo ? `${Number(tempo.toFixed(2))} BPM` : "";
}

function repeatEndWord(times: number): string {
  if (times <= 0) {
    return "";
  }
  return times === 1 ? "repeat ends" : `repeat ends, ${times} times`;
}
