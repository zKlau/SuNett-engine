# Fix tie curves crossing fret numbers in SuNett-engine

Treat this file as the task. Implement the renderer fix, add regression tests, verify it in the browser, and report the results. Work in this engine checkout on `codex/fix-tie-overlap`, branched from `main` at `59f7a4eb33863b40b22a8e63c39770c84c812952` (engine 1.3.1). Check the branch and working tree first. Keep SuNett-web as a read-only comparison. Leave publishing, version bumps, pushes and deployment for a separate request.

## What fails

On guitar 1 of Sweet Child O' Mine, tie strokes from one string run through fret labels on the adjacent string. Look at the stacked 17s in bar 111, the parenthesized (17)s in 112, and the chord ties in 114 and 116. The user wants compact spacing with clearly separated, musically accurate notation. Inspect both ends and the full arc. Keep the ties visible and preserve their association with the correct string, voice and beat.

We reproduced the overlap in the standalone engine with default rendering and with the website's desktop options. Engine 1.3.1 addressed tied bend releases, bend label containment and mobile layout. Preserve those fixes. The screenshot also contains full bends. Check them separately against the parsed bend points before deciding whether any arrow is missing.

## Reproduce before editing

The following local URLs were verified in the previous session. Port 5174 uses the engine checkout with a temporary Vite transform to select the song, track, sizing and scroll target. The regular playground starts with a different song and track. Check the displayed title and track before comparing.

- [Standalone defaults](http://127.0.0.1:5174/#111)
- [Standalone with website desktop options](http://127.0.0.1:5174/?webSpacing#111)
- [Website on theme-testing](http://127.0.0.1:5173/tab?sample=Guns%20N%20Roses%20-%20Sweet%20Child%20O%20Mine.gp3&bar=111)

If the server has stopped, run the Vite playground from `playground` using `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`. Use a temporary local harness or browser request interception to serve the following file in place of `/tabs/mop.gp`. Select track index 0 (Gtr 1) instead of the playground's initial track 5. The playground imports engine source directly. Keep the local song, machine-specific paths and temporary harness out of implementation commits.

```text
C:\Users\denis\Desktop\SuNett-web\frontend\public\songs\Guns N Roses - Sweet Child O Mine.gp3
```

At 1669 × 900 CSS pixels, scroll to the SVG group `[measure-index="110"]` for displayed bar 111. Scroll progressively if virtualization has not mounted it. Inspect the next row too. Row breaks vary with width. For the screenshot layout, adjust the viewport until bars 110–113 share a row. Capture before and after images at identical sizes. Test a phone width of 390 as well.

| Render case | String spacing | Row gap | Rhythm stem | Bottom padding | Note font |
| ----------- | -------------: | ------: | ----------: | -------------: | --------: |
| Web desktop |             18 |      12 |          28 |             64 |        14 |
| Web phone   |             16 |       8 |          24 |             56 |        13 |

Use `stringSpacing`, `rowGap`, `rhythmStemLength`, `measureBottomPadding` and `notes.fontSize`. The phone also sets `measuresPerRow: 1` and `paddingX: 8`. The web renderer enables `wrapMeasures` and virtualizes full tabs. The temporary webSpacing URL always uses the desktop preset. Test the actual phone preset independently. Also test plain engine defaults with no overrides. The six-string staff measured 80 SVG units high with desktop defaults and 90 with web desktop settings.

## Evidence and investigation

- In the standalone default render, the lower 17 occupied approximately x=1422–1436, y=419–434 in viewport coordinates. The upper tie began near (1429, 422), inside those text bounds. With desktop overrides it began around (1432, 418) inside x=1424–1440, y=415–432. These observations identify the collision. Derive geometry from layout data, never from those coordinates.
- Inspect `.tab-note-effect--tie path`, `.tab-note-text`, and the corresponding note backgrounds. Compare bounds in the same coordinate system. Inspect `.tab-note-effect--bend` separately. Website notation opacity is 90%, strings 35%, and barlines 68%. Leave opacity and theme settings alone.
- Start at `packages/engine/src/utils/tabs/noteEffects/tieRenderer.ts` (`renderTie`, `renderOutgoingRowTies`, `tieCurveHeight`) and `noteEffects/effectLayout.ts` (`noteCurveAnchor`). Follow the call chain through `noteEffectsRenderer.ts`, note metrics and continuation handling. Check how hidden tied notes, visible parenthesized labels, bar boundaries and split rows affect anchors.
- Current ties curve downward. The generic anchor uses the note center X and a vertical offset based on half the glyph height plus a gap. Curve height depends on span width. Verify whether either endpoint or the curve intersects neighboring glyphs. The anchor helper is shared with hammer and slide renderers. Prefer a focused layout fix and reuse existing collision/clearance logic where applicable.

## Regression cases

Use synthetic fixtures built from existing test helpers. These observations use displayed bar numbers and one-based string numbers. Parser versions differ between playground and web. Preserve resolved tie pitches even when a raw tie value differs from its source.

1. Bar 110 ends with a bent 17 on string 2. Bar 111 starts with a tie on string 2, then simultaneous 17s on strings 1 and 2 with a bend on string 2, then ties on both strings. Bar 112 continues both ties. Cover same-row and row-break layouts.
2. Bar 114 has a 5/5/3 chord on strings 3–5, a rest, the chord again, then three simultaneous ties. Bar 116 has a 2/3/2/0 chord on strings 1–4 followed by four ties. Include open strings and multi-digit or parenthesized labels.
3. Cover a simple isolated tie, short spans, hidden continuations, an incoming and outgoing row tie, and a wrapped measure. Exercise resizing and virtualized remounts. Check that fixes preserve existing slides, hammer-ons, bends, rests and rhythmic notation.

Start with `packages/engine/tests/tabsRendererTies.test.ts`, `linkedNoteEffectsRenderer.test.ts`, `noteTechniqueEffectsRenderer.test.ts`, `compactRhythmLayout.test.ts` and `tabsRendererVirtualization.test.ts`. Add a test that fails on the original geometry and passes after the fix. Assert that expected paths exist and their actual strokes clear visible fret glyph bounds, accounting for stroke width. A curve's bounding box alone can give false positives. Check the curve itself, including its endpoints. Preserve meaningful continuity across row boundaries.

## Completion

Keep the compact layout. Avoid global spacing increases, shrinking every note, hiding paths, painting over collisions, CSS workarounds, song-specific branches and edits to generated bundles. Preserve timing, playback cursor alignment and selection behavior. Verify both render presets and default behavior visually in the source playground. The website consumes the installed npm build and will continue to show the old behavior until integrated separately.

Run focused tests first, then run these from the repository root using the existing package scripts.

```sh
npm run test --workspace @zklau/sunett-engine -- --runInBand
npm run typecheck --workspace @zklau/sunett-engine
npm run build --workspace @zklau/sunett-engine
npm run lint
```

Review the final diff. Report the verified cause, changed files, regression coverage, test results, before/after evidence for bars 111–112 and 114–116, any remaining limitations, and a local preview URL if available.
