import type { SpanRenderConfig } from "./noteEffectsRender";

export type AnnotationLevels = {
  spans: SpanRenderConfig[];
  spanOffset: number;
  textOffset: number;
  markerOffset: number;
  top: number;
};
