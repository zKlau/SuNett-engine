# @zklau/sunett-engine

## 1.7.0

### Minor Changes

- cf828b4: Add `describeTab(song, trackIndex)`, which describes a track bar by bar in words for screen readers, and `stringName`, which names the string a note is played on.

## 1.6.1

### Patch Changes

- 7c0a0ef: Play Guitar Pro 3-5 songs on the right strings.

## 1.6.0

### Minor Changes

- e0e1e15: Add measure navigation, barline cursor placement and optional mouse and touch dragging. Expose explicit seek events for audio players.

## 1.5.0

### Minor Changes

- 7e46011: Add a `layout: "scroll"` option that moves one time-spaced line of tab past a fixed playhead.

## 1.4.0

### Minor Changes

- a55a01a: Render tab notation the way players expect: beams follow the time signature, with proper flags, half-note stems, rest dots and one bracket per tuplet. Bends rise from the note to above the staff with fractional labels, grace notes are small and steal time from the next beat, hammer-ons and slides continue across barlines, and voices line up in time. Adds section markers, tempo changes, pick strokes, harmonic labels and beat text placed above its beat.

## 1.3.2

### Patch Changes

- e8c301a: Keep ties clear of fret numbers across chords, row breaks and scrolling. Fix missing bends, cramped releases and overlapping labels. Taper notation curves and apply the new `opacity.effect` setting once across joined paths so their tips stay evenly shaded.

## 1.3.1

### Patch Changes

- ee09236: Render tied bend releases with both arrows and keep bend labels within the measure. Wrap oversized measures by default on mobile and keep the visible score aligned with the SVG when its width is constrained.

## 1.3.0

### Minor Changes

- b8dc491: Add the `wrapMeasures` render option to split oversized bars at beat boundaries. Continuation rows keep note sizes readable and use the original measure timing for playback, seeking, and selections.

## 1.2.3

### Patch Changes

- c12c3be: Align the playback cursor with the drawn notes. The cursor, click-to-seek and selection highlights now map song time to the x where each beat is drawn instead of spreading time evenly across the measure, so the cursor reaches a note exactly when it sounds rather than after it.

## 1.2.2

### Patch Changes

- 7ca9359: Make the compact desktop and mobile layout the engine default, including shorter rhythm stems, smaller footers, and the approved 70px reduction from the former app presets. Recompute responsive defaults when the tab container resizes, preserving explicit renderer and theme sizing overrides and collision clearance. No website-specific presets or bundled engine archive are needed.

## 1.2.1

### Patch Changes

- af5db44: Allow shorter rhythm stems and smaller measure footers. Preserve staff-aligned barlines and playback cursors, and reserve clearance for tuplets, multiple voices, bends, and lyrics when compact rows are requested.
- af5db44: Preserve readable fret spacing at narrow widths, honor measures per row, follow dense bars horizontally during playback, and render smooth bend curves with labels derived from normalized pitch points.
- af5db44: Reserve space for slide marks and constrain their paths to the gap between notes. Treat hidden tied fret labels as invisible anchors so outgoing and incoming slides cannot cross the next fret number.

## 1.2.0

### Minor Changes

- c8c8965: Expose score compilation with expressive guitar events and preserve saved playback metadata.

## 1.1.0

### Minor Changes

- 1fb57b2: Add a per-beat timeline (`getBeatTimeline`, `getBeatsAt`, `getCurrentBeats`, `getNextBeatTime`, `getPreviousBeatTime`) and a `beatChanged` event, a playback rate (`setPlaybackRate`/`getPlaybackRate`), caller-defined note classes that survive re-renders (`setNoteClasses`/`getNoteClasses`/`clearNoteClasses`), and export `Emitter`, `BeatTracker`, the timeline helpers and the `Duration`, `TimeSignature` and `Chord` types.

  Fix Guitar Pro 3-5 tabs, whose notes number strings from 1: notes on the lowest string were dropped and the others were drawn one line off. String numbering is now resolved per file format; `noteStringIndex` and `openStringPitch` expose the same mapping.
