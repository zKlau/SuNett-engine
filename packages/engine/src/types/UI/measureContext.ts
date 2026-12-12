import type { Measure, MeasureHeader } from "../measure";

export type MeasureContext = {
  measure: Measure;
  header?: MeasureHeader;
  index: number;
  /** Available at a virtual window boundary to resolve unmounted ties. */
  trackMeasures?: Measure[];
};
