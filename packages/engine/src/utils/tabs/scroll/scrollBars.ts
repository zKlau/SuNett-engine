import type { MeasureContext } from "../../../types/UI/measureContext";
import type { PositionedNote } from "../../../types/UI/noteEffectsRender";
import type { RenderPass } from "../../../types/UI/renderPass";
import { renderMeasure } from "../measureRenderer";
import { createSvgElement } from "../svg";

export type ScrollSpan = { left: number; right: number; ahead: number };

export class ScrollBars {
  private readonly strip: HTMLElement;
  private readonly pass: RenderPass;
  private readonly measures: readonly MeasureContext[];
  private readonly height: number;
  private readonly mounted = new Map<number, SVGSVGElement>();
  private readonly notes = new Map<number, PositionedNote[]>();

  constructor(
    strip: HTMLElement,
    pass: RenderPass,
    measures: readonly MeasureContext[],
    height: number,
  ) {
    this.strip = strip;
    this.pass = pass;
    this.measures = measures;
    this.height = height;
  }

  update({ left, right, ahead }: ScrollSpan): void {
    for (const [index, bar] of this.mounted) {
      if (!this.overlaps(index, left - ahead, right + ahead)) {
        bar.remove();
        this.mounted.delete(index);
      }
    }

    let prepared = false;
    this.measures.forEach((_, index) => {
      if (this.mounted.has(index)) {
        return;
      }
      if (this.overlaps(index, left, right)) {
        this.mount(index);
      } else if (!prepared && this.overlaps(index, right, right + ahead)) {
        prepared = true;
        this.mount(index);
      }
    });
  }

  private overlaps(index: number, left: number, right: number): boolean {
    const { x, width } = this.pass.layout.measureLayouts[index];
    return x + width >= left && x <= right;
  }

  private mount(index: number): void {
    const { x, width } = this.pass.layout.measureLayouts[index];
    const bar = createSvgElement("svg");
    bar.setAttribute("class", "scroll-bar");
    bar.setAttribute("width", `${width}`);
    bar.setAttribute("height", `${this.height}`);
    bar.setAttribute("viewBox", `${x} 0 ${width} ${this.height}`);
    bar.style.position = "absolute";
    bar.style.top = "0";
    bar.style.left = `${x}px`;
    bar.style.overflow = "visible";
    this.draw(bar, index, this.notesBefore(index));
    this.strip.append(bar);
    this.mounted.set(index, bar);
  }

  private notesBefore(index: number): PositionedNote[] {
    if (index === 0) {
      return [];
    }
    if (!this.notes.has(index - 1)) {
      this.draw(createSvgElement("g"), index - 1, []);
    }
    return this.notes.get(index - 1) ?? [];
  }

  private draw(
    parent: Element,
    index: number,
    previousNotes: PositionedNote[],
  ): void {
    this.pass.previousMeasureIndex = index - 1;
    this.pass.previousMeasureRow = 0;
    this.pass.previousNotes = previousNotes;
    renderMeasure(
      parent,
      this.measures[index],
      index,
      this.pass,
      this.measures[index + 1],
    );
    this.notes.set(index, this.pass.previousNotes);
  }
}
