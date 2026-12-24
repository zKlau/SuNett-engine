import type { Song } from "../types/song";
import type { Track } from "../types/track";
import type {
  Selection,
  SelectionDraftUpdate,
  SelectionEventMap,
  SelectionInput,
  SelectionStore,
  SelectionUpdate,
} from "../types/selection";
import type { TabRendererOptions } from "../types/UI/rendererOptions";
import type { CursorOptions } from "../types/UI/cursorOptions";
import type {
  BeatEventMap,
  EngineEventMap,
  LoopRange,
  PlaybackEventMap,
} from "../types/playback";
import { PlaybackState } from "../types/playback";
import type { ThemeLike } from "../theme/resolveTheme";
import type { Theme } from "../theme/theme";
import type { SelectionInputOptions } from "./selectionInput";
import { attachSelectionInput } from "./selectionInput";
import type { PlaybackInputOptions } from "./playbackInput";
import { attachPlaybackInput } from "./playbackInput";
import { attachCursorDrag } from "./cursorDrag";
import type { AutoScrollOptions } from "./playbackFollow";
import { attachPlaybackFollow } from "./playbackFollow";
import type { SnapMode } from "../utils/timing/snapTime";
import { measureAt } from "../utils/timing/snapTime";
import { clamp } from "../utils/functions/clamp";
import type { SongTimeline } from "../utils/timing/measureTimeline";
import { SelectionManager } from "../selection/selectionManager";
import { PlaybackController } from "../playback/playbackController";
import { BeatTracker } from "../playback/beatTracker";
import type { BeatTiming } from "../utils/timing/beatTimeline";
import {
  beatsAt,
  buildBeatTimeline,
  nextBeatStart,
  previousBeatStart,
} from "../utils/timing/beatTimeline";
import { buildSongTimeline } from "../utils/timing/measureTimeline";
import type { NoteRef } from "./noteClasses";
import { NoteClassRegistry } from "./noteClasses";
import { TabsRenderer } from "../utils/tabs/tabsRenderer";
import { computeSongHash } from "../utils/song/songHash";

const PLAYBACK_EVENTS = new Set<keyof PlaybackEventMap>([
  "playbackStarted",
  "playbackPaused",
  "playbackStopped",
  "playbackSeeked",
  "playbackPositionChanged",
]);

const BEAT_EVENTS = new Set<keyof BeatEventMap>(["beatChanged"]);

function isPlaybackEvent(
  event: keyof EngineEventMap,
): event is keyof PlaybackEventMap {
  return PLAYBACK_EVENTS.has(event as keyof PlaybackEventMap);
}

function isBeatEvent(event: keyof EngineEventMap): event is keyof BeatEventMap {
  return BEAT_EVENTS.has(event as keyof BeatEventMap);
}

export type SunettEngineConfig = {
  /** Initial theme: a preset name, a `ThemeInput`, or a built `Theme`. */
  theme?: ThemeLike;
  /** Adapter used to persist and restore selections across sessions. */
  selectionStore?: SelectionStore;
  /** Customises the playback cursor's artwork and CSS class. */
  cursor?: CursorOptions;
};

/**
 * The primary entry point of the package: load a song, render it as a tab, and
 * manage the selections drawn over it. Prefer this over `TabsRenderer` — it
 * covers the same rendering surface and adds song lifecycle, selection state,
 * events, and optional persistence.
 */
export class SunettEngine {
  private readonly selections = new SelectionManager();
  private readonly playback = new PlaybackController();
  private readonly beats = new BeatTracker();
  private readonly noteClasses = new NoteClassRegistry();
  private readonly store?: SelectionStore;
  private readonly theme?: ThemeLike;
  private readonly cursorOptions?: CursorOptions;
  private readonly unsubscribe: () => void;
  private readonly unsubscribePlayback: () => void;
  private song?: Song;
  private timeline?: SongTimeline;
  private barlineMs?: number;
  private renderer?: TabsRenderer;
  private detachInput?: () => void;
  private detachPlaybackInput?: () => void;
  private detachAutoScroll?: () => void;
  private loadGeneration = 0;
  private loading = false;

  constructor(config: SunettEngineConfig = {}) {
    this.theme = config.theme;
    this.store = config.selectionStore;
    this.cursorOptions = config.cursor;
    this.unsubscribe = this.selections.on("selectionsChanged", (selections) =>
      this.onSelectionsChanged(selections),
    );
    const syncMotion = () => this.syncMotion();
    const subscriptions = [
      this.playback.on("playbackPositionChanged", ({ positionMs }) => {
        this.updateCursor(positionMs);
        this.beats.update(positionMs);
      }),
      this.playback.on("playbackStarted", syncMotion),
      this.playback.on("playbackPaused", syncMotion),
      this.playback.on("playbackStopped", syncMotion),
    ];
    this.unsubscribePlayback = () =>
      subscriptions.forEach((unsubscribe) => unsubscribe());
  }

  /**
   * Loads a song: builds a renderer for it, clears any prior selections, and,
   * when a `selectionStore` is configured, restores persisted selections. A
   * later `loadSong` supersedes an in-flight one, so its restored selections
   * are discarded.
   * @param song The parsed song to render and manage selections for.
   */
  async loadSong(song: Song): Promise<void> {
    const generation = ++this.loadGeneration;
    this.detachPlaybackInput?.();
    this.detachPlaybackInput = undefined;
    this.timeline = undefined;
    this.barlineMs = undefined;
    this.playback.setLoop(undefined);
    this.playback.stop();
    this.renderer?.dispose();
    this.noteClasses.clear();
    this.song = song;
    this.renderer = new TabsRenderer(song, {
      theme: this.theme,
      selections: this.selections,
      cursor: this.cursorOptions,
    });

    const songId = computeSongHash(song);
    if (!this.store) {
      this.selections.reset(songId, []);
      return;
    }

    this.loading = true;
    try {
      this.selections.reset(songId, []);
      const restored = await this.store.load(songId);
      if (generation !== this.loadGeneration) {
        return;
      }
      this.selections.reset(songId, restored);
    } finally {
      if (generation === this.loadGeneration) {
        this.loading = false;
      }
    }
  }

  /**
   * Draws the loaded song into its target `<svg>`. Selection changes redraw
   * automatically afterwards.
   * @param trackIndex Index of the track to render.
   * @param options Renderer options forwarded to `TabsRenderer`.
   */
  render(trackIndex = 0, options: TabRendererOptions = {}): void {
    this.renderer?.generateMeasures(trackIndex, {
      ...options,
      notes: this.noteClasses.wrap(options.notes),
    });
    this.playback.setDuration(this.renderer?.getSongDurationMs() ?? 0);
    this.refreshTimeline();
    this.updateCursor(this.playback.getPosition());
  }

  /** Redraws the current tab without recomputing the song setup. */
  rerender(): void {
    this.renderer?.rerender();
  }

  /** The currently loaded song, or `undefined` before the first `loadSong`. */
  getSong(): Song | undefined {
    return this.song;
  }

  /** The tracks of the loaded song, or an empty array if none is loaded. */
  getTracks(): Track[] {
    return this.renderer?.getTracks() ?? [];
  }

  /** The id (hash) of the loaded song, or an empty string if none. */
  getSongId(): string {
    return this.selections.getSongId();
  }

  /** Index of the track currently rendered; `0` before the first `render`. */
  getActiveTrackIndex(): number {
    return this.renderer?.getActiveTrackIndex() ?? 0;
  }

  /** Starts visual playback from the current cursor position. */
  play(): void {
    this.playback.play();
  }

  /** Pauses playback, holding the cursor at the current position. */
  pause(): void {
    this.playback.pause();
  }

  /** Stops playback and resets the cursor to the start (or the loop start). */
  stop(): void {
    this.barlineMs = undefined;
    this.playback.stop();
  }

  /**
   * Moves the cursor to a time position, continuing playback if it is running.
   * @param positionMs The target time in milliseconds.
   */
  seek(positionMs: number): void {
    this.playback.seek(positionMs);
  }

  /** Seeks to the opening barline of a zero-based measure on the rendered track. */
  seekToMeasure(index: number, options: { barline?: boolean } = {}): void {
    const measures = this.timeline?.measures;
    if (!measures?.length || !Number.isInteger(index)) {
      return;
    }
    const target = measures[clamp(index, 0, measures.length - 1)];
    this.barlineMs = options.barline === false ? undefined : target.startMs;
    this.playback.seek(target.startMs);
  }

  /** Moves one measure backward or forward, clamping at the first and last measures. */
  stepMeasure(direction: -1 | 1): void {
    const current =
      this.timeline && measureAt(this.getCurrentPosition(), this.timeline);
    if (current) {
      this.seekToMeasure(current.index + direction);
    }
  }

  /** The current transport state: `"playing" | "paused" | "stopped"`. */
  getPlaybackState(): PlaybackState {
    return this.playback.getState();
  }

  /** The current playback position in milliseconds. */
  getCurrentPosition(): number {
    return this.playback.getPosition();
  }

  /** The speed multiplier playback advances at; `1` is real time. */
  getPlaybackRate(): number {
    return this.playback.getRate();
  }

  /**
   * Sets how fast playback advances, e.g. `0.5` for half speed. Song times
   * and positions stay in song milliseconds. Non-positive values are ignored.
   * @param rate The speed multiplier.
   */
  setPlaybackRate(rate: number): void {
    this.playback.setRate(rate);
    this.syncMotion();
  }

  /**
   * Every beat of the rendered track in song time, ordered by start time.
   * Empty before the first `render`.
   */
  getBeatTimeline(): BeatTiming[] {
    return this.beats.getTimeline().beats;
  }

  /**
   * The beats sounding at a song time, at most one per voice.
   * @param ms The song time in milliseconds.
   * @returns The beats whose span contains `ms`.
   */
  getBeatsAt(ms: number): BeatTiming[] {
    return beatsAt(this.beats.getTimeline(), ms);
  }

  /** The beats under the current playback position. */
  getCurrentBeats(): BeatTiming[] {
    return this.beats.getCurrentBeats();
  }

  /**
   * The start of the first beat after a song time, in any voice.
   * @param ms The song time in milliseconds.
   * @returns The next beat start, or `undefined` past the last beat.
   */
  getNextBeatTime(ms: number): number | undefined {
    return nextBeatStart(this.beats.getTimeline(), ms);
  }

  /**
   * The start of the last beat before a song time, in any voice.
   * @param ms The song time in milliseconds.
   * @returns The previous beat start, or `undefined` before the first beat.
   */
  getPreviousBeatTime(ms: number): number | undefined {
    return previousBeatStart(this.beats.getTimeline(), ms);
  }

  /**
   * Applies caller-defined CSS classes to one note, replacing any it had. The
   * classes survive re-renders and virtualization; the engine attaches no
   * meaning to them.
   * @param ref The note's measure, voice and beat index and string number.
   * @param classNames The classes to apply; an empty array removes them.
   */
  setNoteClasses(ref: NoteRef, classNames: string[]): void {
    this.noteClasses.set(ref, classNames, this.renderer?.getNoteRoot());
  }

  /**
   * The classes applied to a note through {@link setNoteClasses}.
   * @param ref The note to look up.
   */
  getNoteClasses(ref: NoteRef): string[] {
    return this.noteClasses.get(ref);
  }

  /** Removes every class applied through {@link setNoteClasses}. */
  clearNoteClasses(): void {
    this.noteClasses.clear(this.renderer?.getNoteRoot());
  }

  /**
   * The cursor's client-space position at a song time, the inverse of
   * {@link timeAtPoint}. Use it to build custom scroll/focus behavior.
   * @param ms The song time in milliseconds.
   * @returns `{ x, y, height }` in CSS pixels, or `undefined` if not rendered.
   */
  pointAtTime(
    ms: number,
  ): { x: number; y: number; height: number } | undefined {
    return this.renderer?.pointAtTime(ms);
  }

  /** The cursor's bounding rect in client space, or `undefined` if not drawn. */
  getCursorRect(): DOMRect | undefined {
    return this.renderer?.getCursorRect();
  }

  /**
   * Keeps the playback cursor's row in view as it plays and on seek. Off unless
   * called. Scrolls only when the cursor changes row, so it never forces
   * per-frame layout. Call after `render`; replaces any prior attachment and is
   * torn down on `dispose`.
   * @param options Scroll container, margin, alignment, and behavior.
   * @returns A function that detaches auto-scroll.
   */
  enableAutoScroll(options: AutoScrollOptions = {}): () => void {
    this.detachAutoScroll?.();
    const renderer = this.renderer;
    if (!renderer) {
      this.detachAutoScroll = undefined;
      return () => {};
    }
    this.detachAutoScroll = attachPlaybackFollow(
      {
        on: (event, listener) => this.playback.on(event, listener),
        getCursorGeometry: () => renderer.getCursorGeometry(),
        getCursorRect: () => renderer.getCursorRect(),
        getTabElement: () => renderer.getElement(),
      },
      options,
    );
    return this.detachAutoScroll;
  }

  /**
   * Sets or clears the loop range playback wraps within. Passing `null` clears
   * it; `stop()` then resets to the song start again.
   * @param loop The loop range, or `null` to clear.
   */
  setLoop(loop: LoopRange | null): void {
    this.playback.setLoop(loop);
  }

  /** The active loop range, or `undefined` if none is set. */
  getLoop(): LoopRange | undefined {
    return this.playback.getLoop();
  }

  /**
   * Quantises a time in ms to the song's beat or measure grid.
   * @param ms The time to snap.
   * @param mode `"Beat"`, `"Measure"`, or `"None"` (returns `ms` unchanged).
   * @returns The snapped time, or `ms` if no song is rendered.
   */
  snapTime(ms: number, mode: SnapMode): number {
    return this.renderer?.snapTime(ms, mode) ?? ms;
  }

  /**
   * Merges a theme into the renderer and redraws.
   * @param theme A preset name, `ThemeInput`, or built `Theme`.
   * @returns The merged theme, or `undefined` if no song is loaded.
   */
  setTheme(theme: ThemeLike): Theme | undefined {
    return this.renderer?.setTheme(theme);
  }

  /** The renderer's current resolved theme, or `undefined` if none is loaded. */
  getTheme(): Theme | undefined {
    return this.renderer?.getTheme();
  }

  /**
   * Adds a selection to the current song.
   * @param selection The selection without `id`/`songId`, which are generated.
   * @returns The stored selection with `id` and `songId` filled in.
   */
  addSelection(selection: SelectionInput): Selection {
    return this.selections.add(selection);
  }

  /**
   * Updates an existing selection in place.
   * @param id The id of the selection to update.
   * @param updates The fields to change; `id` and `songId` are ignored.
   */
  updateSelection(id: string, updates: SelectionUpdate): void {
    this.selections.update(id, updates);
  }

  /**
   * Removes a selection from the current song.
   * @param id The id of the selection to remove.
   */
  removeSelection(id: string): void {
    this.selections.remove(id);
  }

  /**
   * Lists the selections held for the current song.
   * @returns A copy of the current selections.
   */
  getSelections(): Selection[] {
    return this.selections.getSelections();
  }

  /**
   * Finds a selection by id.
   * @param id The id of the selection to look up.
   * @returns The matching selection, or `undefined` if none has that id.
   */
  getSelection(id: string): Selection | undefined {
    return this.selections
      .getSelections()
      .find((selection) => selection.id === id);
  }

  /**
   * Replaces every selection for the current song, e.g. when loading a saved
   * set.
   * @param selections The selections to store; each is scoped to the current
   * song.
   */
  setSelections(selections: Selection[]): void {
    this.selections.setSelections(selections);
  }

  /**
   * Maps a screen point to a song time, for turning a click or drag into a
   * selection time. Pass a pointer event's `clientX`/`clientY`.
   * @param clientX Screen x in CSS pixels.
   * @param clientY Screen y in CSS pixels.
   * @returns The time in ms, or `undefined` if the point is off the tab.
   */
  timeAtPoint(clientX: number, clientY: number): number | undefined {
    return this.renderer?.timeAtPoint(clientX, clientY);
  }

  /**
   * Finds the selection drawn under a screen point, for hit-testing edits.
   * @param clientX Screen x in CSS pixels.
   * @param clientY Screen y in CSS pixels.
   * @returns The selection under the point, or `undefined`.
   */
  selectionAt(clientX: number, clientY: number): Selection | undefined {
    return this.renderer?.selectionAt(clientX, clientY);
  }

  /**
   * Starts an in-progress draft selection, drawn distinctly but not yet
   * committed. Typically called on pointer down.
   * @param startMs The anchored start time in ms.
   * @param endMs The initial end time in ms; defaults to `startMs`.
   */
  beginDraftSelection(startMs: number, endMs = startMs): void {
    this.selections.beginDraft(startMs, endMs);
    this.renderer?.rerender();
  }

  /**
   * Updates the in-progress draft, e.g. as the pointer moves. No-op when there
   * is no draft.
   * @param updates The draft fields to change (typically `endMs`).
   */
  updateDraftSelection(updates: SelectionDraftUpdate): void {
    this.selections.updateDraft(updates);
    this.renderer?.rerender();
  }

  /**
   * Commits the in-progress draft into a real selection, normalising its time
   * range. Typically called on pointer up.
   * @param extras Fields to merge in on commit, e.g. `label` or `color`.
   * @returns The stored selection, or `undefined` if there was no draft.
   */
  commitDraftSelection(
    extras: SelectionDraftUpdate = {},
  ): Selection | undefined {
    return this.selections.commitDraft(extras);
  }

  /** Discards the in-progress draft without committing it. */
  cancelDraftSelection(): void {
    this.selections.cancelDraft();
    this.renderer?.rerender();
  }

  /** The in-progress draft selection, if any. */
  getDraftSelection(): Selection | undefined {
    return this.selections.getDraftSelection();
  }

  /**
   * Subscribes to a selection or playback lifecycle event.
   * @param event The event name to listen for.
   * @param listener Handler invoked with the event payload.
   * @returns A function that removes the listener.
   */
  on<Key extends keyof EngineEventMap>(
    event: Key,
    listener: (payload: EngineEventMap[Key]) => void,
  ): () => void {
    if (isBeatEvent(event)) {
      return this.beats.on(
        event,
        listener as (payload: BeatEventMap[keyof BeatEventMap]) => void,
      );
    }
    if (isPlaybackEvent(event)) {
      return this.playback.on(
        event,
        listener as (payload: PlaybackEventMap[keyof PlaybackEventMap]) => void,
      );
    }
    return this.selections.on(
      event as keyof SelectionEventMap,
      listener as (payload: SelectionEventMap[keyof SelectionEventMap]) => void,
    );
  }

  /**
   * Removes a previously registered event listener.
   * @param event The event name the listener was registered for.
   * @param listener The handler to remove.
   */
  off<Key extends keyof EngineEventMap>(
    event: Key,
    listener: (payload: EngineEventMap[Key]) => void,
  ): void {
    if (isBeatEvent(event)) {
      this.beats.off(
        event,
        listener as (payload: BeatEventMap[keyof BeatEventMap]) => void,
      );
      return;
    }
    if (isPlaybackEvent(event)) {
      this.playback.off(
        event,
        listener as (payload: PlaybackEventMap[keyof PlaybackEventMap]) => void,
      );
      return;
    }
    this.selections.off(
      event as keyof SelectionEventMap,
      listener as (payload: SelectionEventMap[keyof SelectionEventMap]) => void,
    );
  }

  /**
   * The underlying `TabsRenderer`, for advanced rendering not surfaced here.
   * @returns The renderer, or `undefined` before the first `loadSong`.
   */
  getRenderer(): TabsRenderer | undefined {
    return this.renderer;
  }

  /**
   * Attaches the built-in pointer interaction to the rendered tab: drag to
   * create a selection, right-click to delete the one under the pointer, and
   * double-click to edit it. Call after `render`. Any previous attachment is
   * replaced, and it is torn down on `dispose`.
   * @param options Interaction configuration (buttons, commit/edit hooks).
   * @returns A function that detaches the interaction.
   */
  enableSelectionInput(options: SelectionInputOptions = {}): () => void {
    this.detachInput?.();
    const svg = this.renderer?.getElement();
    if (!svg) {
      this.detachInput = undefined;
      return () => {};
    }
    this.detachInput = attachSelectionInput(svg, this, options);
    return this.detachInput;
  }

  /**
   * Attaches click-to-seek to the rendered tab: a click moves the playback
   * cursor to the clicked time. Set `dragCursor` when selection is disabled
   * to scrub the tab as well. Call after `render`.
   * Any previous attachment is replaced, and it is torn down on `dispose`.
   * @param options Interaction configuration (seek button, snapping).
   * @returns A function that detaches the interaction.
   */
  enablePlaybackInput(options: PlaybackInputOptions = {}): () => void {
    this.detachPlaybackInput?.();
    const svg = this.renderer?.getElement();
    if (!svg) {
      this.detachPlaybackInput = undefined;
      return () => {};
    }
    const detachClick = attachPlaybackInput(svg, this, options);
    const detachDrag = options.dragCursor
      ? attachCursorDrag(svg, this, options)
      : undefined;
    this.detachPlaybackInput = () => {
      detachClick();
      detachDrag?.();
    };
    return this.detachPlaybackInput;
  }

  /**
   * Releases the engine's resources: detaches any pointer interaction, tears
   * down the renderer's `ResizeObserver`, and stops listening for selection
   * changes. Call this when the engine is no longer needed.
   */
  dispose(): void {
    this.detachInput?.();
    this.detachInput = undefined;
    this.detachPlaybackInput?.();
    this.detachPlaybackInput = undefined;
    this.detachAutoScroll?.();
    this.detachAutoScroll = undefined;
    this.playback.stop();
    this.renderer?.dispose();
    this.renderer = undefined;
    this.unsubscribe();
    this.unsubscribePlayback();
  }

  private syncMotion(): void {
    this.renderer?.setMotion(
      this.playback.getState() === PlaybackState.Playing,
      this.playback.getRate(),
    );
  }

  private updateCursor(ms: number): void {
    if (ms !== this.barlineMs) {
      this.barlineMs = undefined;
    }
    this.renderer?.setCursor(ms, ms === this.barlineMs);
  }

  private refreshTimeline(): void {
    const track = this.song?.tracks[this.getActiveTrackIndex()];
    if (!this.song || !track) {
      this.timeline = undefined;
      return;
    }
    this.timeline = buildSongTimeline(this.song, track);
    this.beats.setTimeline(buildBeatTimeline(track, this.timeline));
    this.beats.update(this.playback.getPosition());
  }

  private onSelectionsChanged(selections: Selection[]): void {
    this.renderer?.rerender();
    if (this.store && !this.loading) {
      void this.store.save(this.selections.getSongId(), selections);
    }
  }
}
