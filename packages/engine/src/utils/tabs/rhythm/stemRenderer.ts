import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";
import type { Beat } from "../../../types/beats/beat";
import type { RhythmBeat } from "../../../types/UI/rhythmRender";
import { beamLevel } from "./rhythmBeamsRenderer";
import { createFlagPath, createRhythmDot, createRhythmPath } from "./rhythmSvg";

export type StemLane = { top: number; baseline: number };

export function renderStem(
  parent: SVGGElement,
  { beat, layout }: RhythmBeat,
  { top, baseline }: StemLane,
) {
  const { value, dotted, double_dotted } = beat.duration;
  if (value <= 1) {
    return;
  }

  const stemTop =
    value === 2
      ? baseline - (baseline - top) * constants.RHYTHM_HALF_STEM_RATIO
      : top;
  parent.append(
    createRhythmPath(`M ${layout.x} ${stemTop} V ${baseline}`, "rhythm-stem"),
  );
  renderTremoloSlashes(parent, beat, layout.x, (top + baseline) / 2);

  const dots = double_dotted ? 2 : Number(dotted);
  const level = beamLevel(beat);
  const x =
    layout.x +
    constants.RHYTHM_DOT_OFFSET +
    (level > 0 ? constants.RHYTHM_DOT_OFFSET : 0);
  const y =
    level > 0
      ? baseline -
        (level - 1) * constants.RHYTHM_SECONDARY_BEAM_GAP -
        constants.RHYTHM_BEAM_WIDTH -
        constants.RHYTHM_DOT_CLEARANCE
      : baseline - constants.RHYTHM_DOT_RADIUS;
  for (let index = 0; index < dots; index += 1) {
    parent.append(createRhythmDot(x + index * constants.RHYTHM_DOT_OFFSET, y));
  }
}

export function renderGraceStem(
  parent: SVGGElement,
  { beat, layout }: RhythmBeat,
  top: number,
) {
  const { x } = layout;
  const bottom = top + constants.GRACE_STEM_LENGTH;
  parent.append(
    createRhythmPath(`M ${x} ${top} V ${bottom}`, "rhythm-stem rhythm-grace"),
    createFlagPath(x, bottom, constants.GRACE_FLAG_SCALE),
  );
  if (beat.notes.some((note) => note.effect?.grace?.is_on_beat)) {
    return;
  }
  const size = constants.GRACE_SLASH_SIZE;
  const middle = (top + bottom) / 2;
  parent.append(
    createRhythmPath(
      `M ${x - size} ${middle - size} L ${x + size} ${middle + size}`,
      "rhythm-grace-slash",
    ),
  );
}

function renderTremoloSlashes(
  parent: SVGGElement,
  beat: Beat,
  x: number,
  middleY: number,
) {
  const tremolo = beat.notes.find((note) => note.effect?.tremolo_picking)
    ?.effect.tremolo_picking;
  if (!tremolo) {
    return;
  }
  const count = Math.max(1, Math.round(Math.log2(tremolo.duration.value / 4)));
  const halfWidth = constants.RHYTHM_TREMOLO_SLASH_WIDTH / 2;
  const halfRise = constants.RHYTHM_TREMOLO_SLASH_RISE / 2;
  for (let index = 0; index < count; index += 1) {
    const y =
      middleY + (index - (count - 1) / 2) * constants.RHYTHM_TREMOLO_SLASH_GAP;
    parent.append(
      createRhythmPath(
        `M ${x - halfWidth} ${y + halfRise} L ${x + halfWidth} ${y - halfRise}`,
        "rhythm-tremolo",
        constants.RHYTHM_BEAM_WIDTH / 2,
      ),
    );
  }
}
