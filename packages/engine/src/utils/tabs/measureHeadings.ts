import type { Song } from "../../types/song";

export type MeasureHeading = {
  section?: string;
  tempo?: number;
};

export function collectMeasureHeadings(
  song: Song,
): ReadonlyMap<number, MeasureHeading> {
  const headings = new Map<number, MeasureHeading>();
  let currentTempo = song.tempo;

  song.measure_headers.forEach((header, index) => {
    const section = header.marker?.title.trim() || undefined;
    const changesTempo = header.tempo > 0 && header.tempo !== currentTempo;
    if (changesTempo) {
      currentTempo = header.tempo;
    }
    const tempo =
      changesTempo && index > 0 && !song.hide_tempo ? header.tempo : undefined;
    if (section || tempo) {
      headings.set(index, { section, tempo });
    }
  });
  return headings;
}
