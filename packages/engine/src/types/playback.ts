import type { SelectionEventMap } from "./selection";
import type { BeatTiming } from "../utils/timing/beatTimeline";

/** Whether the transport is advancing, held, or reset to the start. */
export const PlaybackState = {
  Playing: "playing",
  Paused: "paused",
  Stopped: "stopped",
} as const;

/** One of `"playing" | "paused" | "stopped"`. */
export type PlaybackState = (typeof PlaybackState)[keyof typeof PlaybackState];

/** A time range, in milliseconds, the transport loops over while playing. */
export type LoopRange = {
  startMs: number;
  endMs: number;
};

/** Payload carried by every playback event: the current transport time. */
export type PlaybackPositionEvent = {
  /** Current position in milliseconds from the song's beginning. */
  positionMs: number;
};

/** Payloads emitted for each playback lifecycle event. */
export type PlaybackEventMap = {
  playbackStarted: PlaybackPositionEvent;
  playbackPaused: PlaybackPositionEvent;
  playbackStopped: PlaybackPositionEvent;
  /** An explicit seek, delivered before the corresponding position update. */
  playbackSeeked: PlaybackPositionEvent;
  playbackPositionChanged: PlaybackPositionEvent;
};

/** Payload emitted when the set of beats under the playback position changes. */
export type BeatChangedEvent = {
  /** Current position in milliseconds from the song's beginning. */
  positionMs: number;
  /** The beats sounding at `positionMs`, at most one per voice. */
  beats: BeatTiming[];
};

/** Payloads emitted as playback crosses beat boundaries. */
export type BeatEventMap = {
  beatChanged: BeatChangedEvent;
};

/** Every event the engine surfaces: selection, playback and beat lifecycles. */
export type EngineEventMap = SelectionEventMap &
  PlaybackEventMap &
  BeatEventMap;
