# SuNett-engine

Render guitar tablature as SVG in the browser from parsed Guitar Pro song data.

## Install

```bash
npm install @zklau/sunett-engine
```

## Song data

The engine renders a `Song` object, the parsed Guitar Pro model. It does not parse files itself, so bring your own parser; any source works as long as it produces the `Song` shape. Import the type to check your data against it:

```ts
import type { Song } from "@zklau/sunett-engine";
```

## Quick start

Add an `<svg>` with the target id (default `#tabs`):

```html
<svg id="tabs"></svg>
```

Load a `Song` and render a track:

```ts
import { SunettEngine } from "@zklau/sunett-engine";
import type { Song } from "@zklau/sunett-engine";

const song: Song = getYourParsedSong();

const engine = new SunettEngine();
await engine.loadSong(song);
engine.render(0);
```

`render(trackIndex)` draws a track. The tab is responsive and redraws on resize. Call `engine.dispose()` when you are done.

Switch tracks by rendering another index; list them with `getTracks`:

```ts
engine.getTracks().forEach((track, i) => console.log(i, track.name));
engine.render(2);
```

## Narrow containers

Notes keep enough horizontal space for their fret numbers, including short notes after a long note. Use `measuresPerRow` to limit how many bars share a row. A particularly dense bar can exceed `maxMeasureWidth` and the container width to preserve readability.

The engine splits oversized bars at beat boundaries in containers up to 760 px wide. Set `wrapMeasures: true` to enable wrapping at every width, or `wrapMeasures: false` to keep each bar on one row. The measure number appears on the first row, and the cursor, seeking, and selections use the original measure timing.

```ts
engine.render(0, { wrapMeasures: true });
```

Keep the SVG at its rendered width inside a scrollable wrapper so a dense bar can be panned without shrinking the notes:

```html
<div class="tab-scroll"><svg id="tabs"></svg></div>
```

```css
.tab-scroll {
  max-width: 100%;
  overflow-x: auto;
}
.tab-scroll > svg {
  display: block;
  width: auto;
  min-width: 100%;
}
```

`engine.enableAutoScroll()` also follows the cursor horizontally within this wrapper.

Compact sizing is the engine default. It follows the tab container width and updates on resize:

| Setting              | Above 760 px | 760 px and below |
| -------------------- | ------------ | ---------------- |
| String spacing       | 18 px        | 16 px            |
| Derived note font    | 14 px        | 13 px            |
| Rhythm stem baseline | 28 px        | 24 px            |
| Preferred footer     | 64 px        | 56 px            |
| Row gap              | -58 px       | -62 px           |

The row gaps include the approved 70 px reduction from the former application presets (12 px desktop and 8 px mobile). They reduce the unused space around each staff; the footer still expands when tuplets, additional voices, bends, vibrato, or lyrics need clearance. Barline and cursor heights match the strings.

Renderer options override theme sizing, and theme sizing overrides engine defaults. Consumers upgrading from application-specific presets should remove their old `stringSpacing`, `notes.fontSize`, `rowGap`, `rhythmStemLength`, and `measureBottomPadding` overrides to adopt the defaults. For example:

```ts
engine.render(0, { target: document.querySelector("svg")! });
```

To retain older sizing explicitly:

```ts
engine.render(0, {
  stringSpacing: 20,
  notes: { fontSize: 12.5 },
  rhythmStemLength: 42,
  measureBottomPadding: 110,
  rowGap: 34,
});
```

## Scrolling layout

`layout: "scroll"` draws one line whose notes are spaced by time and move past a fixed playhead, for play-along views. Playback, note classes, notation and click-to-seek work as on a page.

```ts
engine.render(0, {
  layout: "scroll",
  scroll: { playheadRatio: 0.24, pixelsPerSecond: "auto" },
});
```

- `playheadRatio` is where the playhead sits, as a share of the width.
- `pixelsPerSecond` is constant for the whole song. `"auto"` picks one speed per track that fits its close notes, keeping at least 1.2 seconds visible ahead. Notes that are still too close on one string are drawn smaller, never moved.
- The engine wraps the `<svg>` in an element of its own and removes it when you render a page or dispose the engine. Do not rely on the `<svg>`'s direct parent.
- Selections, the cursor artwork, auto-scroll and the `notes` pointer hooks do not apply.
- Bars are drawn outside the target `<svg>`, in `.scroll-strip`. Style the playhead through `.scroll-playhead`.

Without `SunettEngine`, call `setCursor(ms)` and `setMotion(playing, rate)` on `TabsRenderer`.

## Virtualization

By default only the measures near the viewport are drawn, added and removed as the tab scrolls, so long songs stay fast. Turn it off to draw every measure up front:

```ts
engine.render(0, { virtualize: false });
```

It follows the nearest scrollable ancestor of the `<svg>` (falling back to `window`). Point it at a specific container, and tune how many extra rows stay rendered past each edge, when a wrapper owns the scroll:

```ts
engine.render(0, {
  scrollContainer: document.getElementById("tab-scroll")!,
  overscanRows: 5,
});
```

## Playback

```ts
engine.play();
engine.pause();
engine.stop();
engine.seek(4000);

engine.on("playbackPositionChanged", ({ positionMs }) => {
  console.log(positionMs);
});

engine.enableAutoScroll();
```

After rendering, call `engine.stepMeasure(-1)` or `engine.stepMeasure(1)` to
move to the previous or next opening barline. `engine.seekToMeasure(index)`
uses a zero-based index. Both clamp to the first and last measures of the
active track, count a wrapped measure once and preserve playback state.
Use `{ barline: false }` as the second argument to `seekToMeasure` for normal
beat placement. `pointAtTime` follows the visible marker while it is on a barline.

For an external audio player, `playbackSeeked` supplies the destination in
`positionMs` before the normal position update. It fires only for explicit seeks.
Use `measureAt(ms, timeline)` to look up the measure containing a song time.

### Looping

Set a loop range and playback wraps within it, for practising a passage. Pass `null` to clear it:

```ts
engine.setLoop({ startMs: 4000, endMs: 12000 });
engine.play();

engine.setLoop(null);
```

## Cursor

A playhead marker tracks the playback position. By default it is a built-in marker scaled to the staff height. Customise its artwork and CSS hooks through the `cursor` config:

```ts
new SunettEngine({
  cursor: {
    svg: `<svg viewBox="0 0 4 100"><rect width="4" height="100" /></svg>`,
    className: "my-cursor",
  },
});
```

`svg` takes SVG markup or a factory `(document) => SVGElement`; it is scaled to the staff and centred on the playhead. The cursor element always carries the `playback-cursor` class, and `className` adds your own, so both can be styled from a stylesheet:

```css
.playback-cursor {
  fill: #ef4444;
}
```

## Selections

Attach the built-in pointer interaction, or manage selections directly:

```ts
engine.enableSelectionInput();
engine.enablePlaybackInput();

const selection = engine.addSelection({
  startMs: 0,
  endMs: 6000,
  label: "intro",
});

engine.on("selectionsChanged", (selections) => console.log(selections));
```

`enableSelectionInput` lets a user drag to create, right-click to delete, and double-click to edit. Hooks decide what a new selection stores and confirm edits and deletes:

```ts
engine.enableSelectionInput({
  onCreate: (range) => ({ label: "practice", color: "#22c55e" }),
  onEdit: (selection) => ({ label: prompt("New label:") ?? selection.label }),
  onDelete: (selection) => confirm(`Delete "${selection.label}"?`),
});
```

`enablePlaybackInput` makes a click seek to that time while a drag still selects.

With selection disabled, call `engine.enablePlaybackInput({ dragCursor: true })`
to drag the cursor between rows in the page layout. A mouse drag may start
anywhere on the score. Touch drags start on the marker so the rest of the
page still scrolls. A drag pauses playback and resumes it on release if it was
playing. Cancellation restores the starting time. Call the returned function
before switching back to selection mode.

Pass `onSeek(positionMs, dragging)` to handle the transport yourself. The
callback receives `true` for drag previews and `false` for clicks, release,
or cancellation. The host then handles pausing, seeking and resuming.

### Snapping

Both inputs, and `snapTime`, quantise times to the grid with `SnapMode` (`None`, `Beat`, `Measure`):

```ts
import { SnapMode } from "@zklau/sunett-engine";

engine.enableSelectionInput({ snap: SnapMode.Beat });
engine.enablePlaybackInput({ snap: SnapMode.Measure });

engine.snapTime(4123, SnapMode.Beat);
```

Pass a `selectionStore` to persist selections across sessions. It is an adapter with `load` and `save`, keyed by song id, so you decide where selections live (localStorage, a database, an API):

```ts
import type { SelectionStore, Selection } from "@zklau/sunett-engine";

const localStore: SelectionStore = {
  async load(songId): Promise<Selection[]> {
    return JSON.parse(localStorage.getItem(`sel:${songId}`) ?? "[]");
  },
  async save(songId, selections): Promise<void> {
    localStorage.setItem(`sel:${songId}`, JSON.stringify(selections));
  },
};

new SunettEngine({ selectionStore: localStore });
```

On `loadSong`, saved selections are restored; on every change, `save` runs fire-and-forget.

## Screen readers

A drawing says nothing to a screen reader. `describeTab` gives the same track in English, one text per bar, with silent bars joined:

```ts
import { describeTab } from "@zklau/sunett-engine";

describeTab(song, 0);
// ["Bar 1. 4/4 time, 120 BPM. Quarter: D string fret 3. G string open.", "Bars 2 to 3. Rest."]
```

Put the texts in a visually hidden list and hide the `<svg>` with `aria-hidden="true"`. `stringName(song, track, note.string)` gives the name of one string, such as `"high E"`.

## Theming

Colours are never hardcoded. Every visual property is an SVG presentation attribute pointing at a `--sunett-*` CSS variable, so your stylesheet always wins without `!important`. Pick the lowest tier that fits.

### No setup

Colours follow `currentColor`, so the tab reads correctly on light and dark pages with no configuration.

```ts
engine.render(0);
```

### A preset

Scope to one tab, or to the whole page. Pick one route, not both.

```ts
engine.setTheme("dark");
```

```ts
import "@zklau/sunett-engine/themes/dark.css";
```

| Preset          | Use it when                                                    |
| --------------- | -------------------------------------------------------------- |
| `default`       | Anything. Sets no colours; follows `currentColor`.             |
| `dark`          | You want an explicit dark palette regardless of the host page. |
| `high-contrast` | Accessibility. Follows forced-colours mode.                    |

`dark` ignores `prefers-color-scheme`; importing or passing it is an explicit choice.

### A custom theme

`defineTheme` is sugar over the variables. Every field is optional; omitted fields keep their fallback.

```ts
import { SunettEngine, defineTheme } from "@zklau/sunett-engine";

const myTheme = defineTheme({
  colors: { fg: "#111", background: "#fff", accent: "#c084fc" },
  fonts: { noteFamily: "JetBrains Mono, monospace" },
  lines: { stringWidth: 2 },
  sizing: { noteFontSize: 14, stringSpacing: 22 },
});

new SunettEngine({ theme: myTheme });
```

Start from a preset instead of restating it:

```ts
import { ThemePresets, defineTheme, mergeThemes } from "@zklau/sunett-engine";

const theme = mergeThemes(
  ThemePresets.dark,
  defineTheme({ colors: { accent: "#f472b6" } }),
);
```

Or set the variables in your own CSS:

```css
:root {
  --sunett-color-fg: #111;
  --sunett-color-accent: #c084fc;
}
```

### Variables

| Variable                   | `defineTheme` field | Fallback                  |
| -------------------------- | ------------------- | ------------------------- |
| `--sunett-color-fg`        | `colors.fg`         | `currentColor`            |
| `--sunett-color-muted`     | `colors.muted`      | `currentColor` at 55%     |
| `--sunett-color-note-fg`   | `colors.noteFg`     | `--sunett-color-fg`       |
| `--sunett-color-note-bg`   | `colors.noteBg`     | `Canvas`                  |
| `--sunett-color-bg`        | `colors.background` | `transparent`             |
| `--sunett-color-string`    | `colors.string`     | `--sunett-color-fg`       |
| `--sunett-color-barline`   | `colors.barline`    | `--sunett-color-fg`       |
| `--sunett-color-accent`    | `colors.accent`     | `--sunett-color-fg`       |
| `--sunett-font-note`       | `fonts.noteFamily`  | `ui-monospace, monospace` |
| `--sunett-font-label`      | `fonts.labelFamily` | `system-ui, sans-serif`   |
| `--sunett-font-label-size` | `fonts.labelSize`   | `11px`                    |
| `--sunett-string-opacity`  | `opacity.string`    | `0.35`                    |
| `--sunett-barline-opacity` | `opacity.barline`   | `0.68`                    |
| `--sunett-effect-opacity`  | `opacity.effect`    | `0.85`                    |
| `--sunett-string-width`    | `lines.stringWidth` | `1`                       |

`sizing` fields (`noteFontSize`, `stringSpacing`, `rowSpacing`, and their clamps) feed layout math, so they are numeric and work from `defineTheme` only, never a preset CSS file. An explicit `TabRendererOptions` value (`notes.fontSize`, `stringSpacing`) outranks a theme's `sizing`.
