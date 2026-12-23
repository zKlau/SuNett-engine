import type { MeasureBounds } from "../../types/UI/measureBounds";
import type { MeasureContext } from "../../types/UI/measureContext";
import type { RenderPass } from "../../types/UI/renderPass";
import { createSvgElement } from "./svg";
import { annotationLevels } from "./annotationLevels";
import { measureTextRows } from "./beatTextLayout";
import { renderMeasureHeading } from "./measureHeadingRenderer";
import { renderBarlines } from "./barlineRenderer";
import { measureFragmentNotes } from "./measureFragments";
import {
  renderMeasureIndex,
  renderStringLines,
  renderTempo,
  renderTimeSignatureLabel,
  renderTuningLabels,
} from "./measureFrameRenderer";
import {
  renderMeasureContent,
  shouldRenderTimeSignature,
} from "./measureContentRenderer";

export function renderMeasure(
  parent: Element,
  measureContext: MeasureContext,
  index: number,
  pass: RenderPass,
  nextMeasureContext?: MeasureContext,
): SVGGElement | undefined {
  const { layout, totalMeasures } = pass;
  const measureLayout = layout.measureLayouts[index];

  if (!measureLayout) {
    return undefined;
  }

  const previousLayout = layout.measureLayouts[index - 1];
  const nextLayout = layout.measureLayouts[index + 1];
  const isRowStart =
    !previousLayout || previousLayout.row !== measureLayout.row;
  const isRowEnd = !nextLayout || nextLayout.row !== measureLayout.row;
  const isFirstMeasure = index === 0;
  const isLastMeasure = index === totalMeasures - 1;

  const { x, y, width, fragment } = measureLayout;
  const measureGroup = createSvgElement("g");
  const stringsGroup = createSvgElement("g");
  const barlinesGroup = createSvgElement("g");
  const notesGroup = createSvgElement("g");
  const rhythmGroup = createSvgElement("g");
  const notationGroup = createSvgElement("g");
  const labelsGroup = createSvgElement("g");

  measureGroup.setAttribute("class", "measure");
  measureGroup.setAttribute("measure-index", `${measureContext.index}`);
  if (fragment) {
    measureGroup.setAttribute("measure-part", `${fragment.part}`);
  }
  measureGroup.setAttribute(
    "measure-number",
    `${measureContext.measure.number}`,
  );
  measureGroup.setAttribute("x", `${x}`);
  measureGroup.setAttribute("y", `${y}`);

  stringsGroup.setAttribute("class", "measure-strings");
  barlinesGroup.setAttribute("class", "measure-barlines");
  notesGroup.setAttribute("class", "measure-notes");
  rhythmGroup.setAttribute("class", "measure-rhythm");
  notationGroup.setAttribute("class", "measure-notation");
  labelsGroup.setAttribute("class", "measure-labels");

  const bounds: MeasureBounds = {
    x,
    y,
    width,
    height: layout.measureHeight,
    bottomPadding: layout.bottomPadding,
    stringSpacing: layout.stringSpacing,
    isLastMeasure,
    timeLead: layout.timeLead,
  };
  const isTimed = layout.timeLead !== undefined;
  const showTimeSignature =
    !fragment?.part &&
    shouldRenderTimeSignature(
      measureContext,
      isFirstMeasure,
      pass.song.measure_headers[measureContext.index - 1],
    );

  const rowLayouts = isTimed
    ? [measureLayout]
    : layout.measureLayouts.filter(
        (candidate) => candidate.row === measureLayout.row,
      );
  const annotations = annotationLevels(
    rowLayouts.map(
      ({ measureIndex }) =>
        measureContext.trackMeasures?.[measureIndex ?? -1] ??
        measureContext.measure,
    ),
    pass.metrics.fontSize,
    pass.labelFontSize,
    measureTextRows(measureContext.measure, width, pass.labelFontSize),
  );
  if (!fragment?.part) {
    renderMeasureIndex(labelsGroup, measureContext, x, y);
    const heading = pass.headings?.get(measureContext.index);
    if (heading) {
      renderMeasureHeading(
        labelsGroup,
        bounds,
        heading,
        annotations.markerOffset,
      );
    }
  }
  if (isTimed && showTimeSignature) {
    renderTimeSignatureLabel(labelsGroup, measureContext, bounds, index);
  }
  if (!isTimed) {
    renderStringLines(
      stringsGroup,
      bounds,
      layout.stringCount,
      pass.stringByIndex,
    );
  }
  if (isFirstMeasure) {
    renderTempo(labelsGroup, bounds, pass.song);
    renderTuningLabels(
      labelsGroup,
      bounds,
      pass.tuningLabels,
      layout.stringCount,
    );
  }
  renderBarlines({
    parent: barlinesGroup,
    measureContext,
    bounds,
    isRowStart,
    isFirstMeasure,
    fragment,
  });

  const rowRightX = Math.max(
    ...rowLayouts.map((candidate) => candidate.x + candidate.width),
  );

  const previousMeasureNotes =
    pass.previousMeasureIndex === index - 1 ? pass.previousNotes : [];
  const previousNotes =
    pass.previousMeasureRow === measureLayout.row ? previousMeasureNotes : [];
  const positionedNotes = renderMeasureContent({
    notesParent: notesGroup,
    rhythmParent: rhythmGroup,
    notationParent: notationGroup,
    measureContext,
    fragment,
    bounds,
    stringCount: layout.stringCount,
    invertStrings: pass.config.invertStrings,
    reverseStrings: pass.reverseStrings,
    stringOffset: pass.stringOffset,
    noteConfig: pass.config.notes,
    noteMetrics: pass.metrics,
    previousNotes,
    previousMeasureNotes,
    nextMeasure:
      nextLayout?.row === measureLayout.row
        ? nextMeasureContext?.measure
        : undefined,
    nextRowMeasure:
      isRowEnd && nextMeasureContext
        ? measureFragmentNotes(nextMeasureContext.measure, nextLayout?.fragment)
        : undefined,
    annotations,
    showTimeSignature: showTimeSignature && !isTimed,
    lyrics: pass.lyricsByMeasure.get(measureContext.index) ?? [],
    rowRightX,
    labelFontSize: pass.labelFontSize,
    rhythmStemLength: pass.config.rhythmStemLength,
  });

  measureGroup.append(
    stringsGroup,
    barlinesGroup,
    notesGroup,
    rhythmGroup,
    notationGroup,
    labelsGroup,
  );
  parent.append(measureGroup);

  pass.previousMeasureIndex = index;
  pass.previousMeasureRow = measureLayout.row;
  pass.previousNotes = positionedNotes;

  return measureGroup;
}
