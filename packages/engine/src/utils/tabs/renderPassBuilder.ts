import { TabsRendererConstants as constants } from "../../constants/tabRendererConstants";
import { resolveLabelFontSize } from "../../theme/theme";
import type { RenderPass } from "../../types/UI/renderPass";
import type { TabLayout } from "../../types/UI/tabLayout";
import { buildLyricsByMeasure } from "./lyricsLayout";
import { collectMeasureHeadings } from "./measureHeadings";
import { resolveNoteMetrics } from "./noteMetrics";
import type { TabRenderSessionParams } from "./tabRenderSession";

export function buildRenderPass(
  params: TabRenderSessionParams,
  layout: TabLayout,
): RenderPass {
  const { song, track, theme, config, resolvedTrackIndex } = params;
  return {
    song,
    stringByIndex: theme.stringByIndex,
    layout,
    config,
    metrics: resolveNoteMetrics(config.notes, layout.stringSpacing),
    labelFontSize: resolveLabelFontSize(theme) ?? constants.BEAT_TEXT_FONT_SIZE,
    totalMeasures: layout.measureLayouts.length,
    reverseStrings: params.reverseStrings,
    stringOffset: params.stringOffset,
    tuningLabels: params.tuningLabels,
    lyricsByMeasure: buildLyricsByMeasure(song, track, resolvedTrackIndex),
    headings: collectMeasureHeadings(song),
    previousNotes: [],
  };
}
