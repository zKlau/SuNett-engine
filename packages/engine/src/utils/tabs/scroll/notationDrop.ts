import { TabsRendererConstants as constants } from "../../../constants/tabRendererConstants";

export function notationDrop(timeLead?: number): number {
  return timeLead === undefined
    ? 0
    : Math.max(0, timeLead - constants.RHYTHM_STEM_START_OFFSET);
}
