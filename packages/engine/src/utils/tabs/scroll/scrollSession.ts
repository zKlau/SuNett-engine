import { applyTheme, clearTheme } from "../../../theme/themeDom";
import { TabsRendererConstants } from "../../../constants/tabRendererConstants";
import type { Transport } from "../../../types/UI/scrollOptions";
import { buildBeatTimeline } from "../../timing/beatTimeline";
import { resolveNoteMetrics } from "../noteMetrics";
import type { RafScheduler } from "../rafScheduler";
import { rafScheduler } from "../rafScheduler";
import { buildRenderPass } from "../renderPassBuilder";
import type { TabRenderSessionParams } from "../tabRenderSession";
import { normalizeOptions } from "../tabsOptionsNormalizer";
import { buildVisualTimeline } from "../visualTimeline";
import { ScrollBars } from "./scrollBars";
import { renderScrollFrame } from "./scrollFrame";
import { calculateScrollLayout, createScrollAnchors } from "./scrollLayout";
import { ScrollMotion } from "./scrollMotion";
import { resolveScrollSpeed } from "./scrollSpeed";
import type { ScrollStage } from "./scrollStage";
import { createScrollStage } from "./scrollStage";

type ScrollView = {
  measuredWidth: number;
  width: number;
  playheadX: number;
  pixelsPerSecond: number;
  bars: ScrollBars;
  motion: ScrollMotion;
};

export class ScrollSession {
  private readonly params: TabRenderSessionParams;
  private readonly transport: Transport;
  private readonly frameScheduler: RafScheduler;
  private stage?: ScrollStage;
  private view?: ScrollView;
  private resizeObserver?: ResizeObserver;

  constructor(params: TabRenderSessionParams, transport: Transport) {
    this.params = params;
    this.transport = transport;
    this.frameScheduler = rafScheduler(() => this.rerender());
  }

  start(): () => void {
    this.stage = createScrollStage(this.params.svg);
    this.rerender();
    this.resizeObserver = new ResizeObserver(() => {
      if (this.stage?.root.clientWidth !== this.view?.measuredWidth) {
        this.frameScheduler.schedule();
      }
    });
    this.resizeObserver.observe(this.stage.root);
    return () => this.stop();
  }

  rerender(): void {
    const { stage, params } = this;
    if (!stage) {
      return;
    }
    const { svg, theme, track, timeline, measures } = params;
    const width = stage.root.clientWidth;
    const config = normalizeOptions(
      params.options,
      theme.sizing,
      width || undefined,
    );
    const stageWidth = width || config.defaultMeasureWidth;
    const playheadX = stageWidth * config.scroll.playheadRatio;
    const metrics = resolveNoteMetrics(config.notes, config.stringSpacing);
    const pixelsPerSecond =
      config.scroll.pixelsPerSecond ??
      resolveScrollSpeed({
        beats: buildBeatTimeline(track, timeline).beats,
        noteWidth:
          metrics.backgroundHeight + TabsRendererConstants.NOTE_MIN_GAP,
        widthAhead: stageWidth - playheadX,
      });
    const layout = calculateScrollLayout({
      track,
      config,
      annotations: params.layoutAnnotations,
      measures,
      timeline,
      pixelsPerSecond,
    });
    const height = layout.paddingY + layout.measureHeight + config.paddingY;
    const pass = buildRenderPass({ ...params, config }, layout);

    this.view?.motion.stop();
    stage.strip.replaceChildren();
    for (const element of [svg, stage.strip]) {
      clearTheme(element);
      applyTheme(theme, element);
    }
    renderScrollFrame({
      svg,
      pass,
      tuningLabels: pass.tuningLabels,
      width: stageWidth,
      height,
      playheadX,
    });
    this.view = {
      measuredWidth: width,
      width: stageWidth,
      playheadX,
      pixelsPerSecond,
      bars: new ScrollBars(
        stage.strip,
        { ...pass, tuningLabels: [] },
        measures.map((context) => ({
          ...context,
          trackMeasures: track.measures,
        })),
        height,
      ),
      motion: new ScrollMotion(stage.strip, {
        playheadX,
        pixelsPerSecond,
        durationMs: timeline.durationMs,
      }),
    };
    this.move();

    const visualTimeline = buildVisualTimeline(layout, measures, timeline);
    params.interaction.update({
      svg,
      layout,
      timeline,
      visualTimeline,
      trackIndex: params.activeTrackIndex,
      anchorsFor: createScrollAnchors(layout, visualTimeline),
      scrollOffset: () => this.offset(),
    });
  }

  move(): void {
    const { view } = this;
    if (!view) {
      return;
    }
    const left = this.offset();
    view.bars.update({
      left,
      right: left + view.width,
      ahead: view.width,
    });
    view.motion.update(this.transport);
  }

  getNoteRoot(): ParentNode | undefined {
    return this.stage?.strip;
  }

  private offset(): number {
    const { view, transport } = this;
    return view
      ? (transport.positionMs / 1000) * view.pixelsPerSecond - view.playheadX
      : 0;
  }

  private stop(): void {
    this.resizeObserver?.disconnect();
    this.frameScheduler.cancel();
    this.view?.motion.stop();
    this.view = undefined;
    clearTheme(this.params.svg);
    this.stage?.remove();
    this.stage = undefined;
  }
}
