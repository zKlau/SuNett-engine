import type { Song } from "../../types/song";
import type { Track } from "../../types/track";
import { collectMeasureHeadings } from "../tabs/measureHeadings";
import { barHeading } from "./barHeading";
import { describeVoice } from "./describeVoice";
import { joinWords } from "./joinWords";

type BarWords = {
  first: number;
  last: number;
  heading: string;
  notes: string;
};

/**
 * Describes a track in English, for screen readers and other places a drawing
 * cannot be seen. Follows the same rules as the drawing for tempo, time
 * signatures, held notes and bend sizes.
 * @param song The song the track belongs to.
 * @param trackIndex The track to describe.
 * @returns One text per bar, in order. Silent bars in a row share one text, and
 * a track that does not exist gives an empty list.
 * @example
 * describeTab(song, 0)[0];
 * // "Bar 1. 4/4 time, 120 BPM. Quarter: D string fret 3. G string open."
 */
export function describeTab(song: Song, trackIndex: number): string[] {
  const track = song.tracks[trackIndex];
  if (!track) {
    return [];
  }

  const headings = collectMeasureHeadings(song);
  const bars: BarWords[] = [];
  track.measures.forEach((measure, index) => {
    const context = { measure, header: song.measure_headers[index], index };
    const heading = barHeading(song, context, headings.get(index));
    const notes = describeVoices(song, track, index);
    const previous = bars[bars.length - 1];
    if (previous && !previous.notes && !notes && !heading) {
      previous.last = index + 1;
    } else {
      bars.push({ first: index + 1, last: index + 1, heading, notes });
    }
  });
  return bars.map(barWords);
}

function describeVoices(song: Song, track: Track, index: number): string {
  return track.measures[index].voices
    .flatMap(({ beats }, voiceIndex) =>
      beats.some(({ notes }) => notes.length > 0)
        ? [describeVoice(song, track, index, voiceIndex)]
        : [],
    )
    .join(" At the same time: ");
}

function barWords({ first, last, heading, notes }: BarWords): string {
  const bars = first === last ? `Bar ${first}` : `Bars ${first} to ${last}`;
  return joinWords([bars, heading, notes || "Rest."], ". ");
}
