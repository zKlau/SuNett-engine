import { ScrollLayoutConstants as constants } from "../../../constants/scrollLayoutConstants";
import type { NoteRenderRequest } from "../../../types/UI/notesRender";
import { clamp } from "../../functions/clamp";
import { scaleNoteMetrics } from "../noteMetrics";

export function fitCloseNotes(notes: NoteRenderRequest[]): NoteRenderRequest[] {
  return notes.map((request) => {
    const room = Math.min(
      ...notes
        .filter(({ note }) => note.string === request.note.string)
        .map(({ beatLayout }) => Math.abs(beatLayout.x - request.beatLayout.x))
        .filter((distance) => distance > 0),
    );
    const scale = clamp(
      room / request.metrics.backgroundHeight,
      constants.MIN_NOTE_SCALE,
      1,
    );
    return scale === 1
      ? request
      : { ...request, metrics: scaleNoteMetrics(request.metrics, scale) };
  });
}
