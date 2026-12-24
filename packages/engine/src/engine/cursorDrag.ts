import type { SunettEngine } from "./sunettEngine";
import type { PlaybackInputOptions } from "./playbackInput";
import { SnapMode } from "../utils/timing/snapTime";
import { enableCursorHandle } from "../utils/tabs/cursorRenderer";
import { applyInteractionStyles, capturePointer } from "./pointerInteraction";

type Drag = {
  id: number;
  origin: number;
  position: number;
  playing: boolean;
};

export function attachCursorDrag(
  svg: SVGSVGElement,
  engine: SunettEngine,
  options: PlaybackInputOptions,
): () => void {
  const wrapper = svg.parentElement;
  const overlay = wrapper?.querySelector<SVGSVGElement>(
    ".playback-cursor-layer",
  );
  if (!wrapper || !overlay) {
    return () => {};
  }

  const disableHandle = enableCursorHandle(overlay);
  const restoreStyles = applyInteractionStyles(overlay, true);
  const listeners = new AbortController();
  const { signal } = listeners;
  const originalCursor = wrapper.style.cursor;
  let drag: Drag | undefined;

  function timeAt(event: PointerEvent): number | undefined {
    const ms = engine.timeAtPoint(event.clientX, event.clientY);
    return ms === undefined
      ? undefined
      : engine.snapTime(ms, options.snap ?? SnapMode.None);
  }

  function seek(ms: number, dragging: boolean): void {
    if (options.onSeek) {
      options.onSeek(ms, dragging);
    } else {
      engine.seek(ms);
    }
  }

  const finish = (cancel: boolean) => {
    if (!drag) {
      return;
    }
    const current = drag;
    drag = undefined;
    wrapper.style.cursor = originalCursor;
    if (wrapper.hasPointerCapture?.(current.id)) {
      wrapper.releasePointerCapture(current.id);
    }
    seek(cancel ? current.origin : current.position, false);
    if (!options.onSeek && current.playing) {
      engine.play();
    }
  };

  wrapper.addEventListener(
    "pointerdown",
    (event) => {
      if (
        drag ||
        event.defaultPrevented ||
        !event.isPrimary ||
        event.button !== (options.seekButton ?? 0)
      ) {
        return;
      }
      if (!(event.target instanceof Element)) {
        return;
      }
      const handle = event.target.closest(".playback-cursor-handle");
      if (
        !handle &&
        (event.pointerType !== "mouse" || !svg.contains(event.target))
      ) {
        return;
      }
      const origin = engine.getCurrentPosition();
      const position = handle ? origin : timeAt(event);
      if (position === undefined) {
        return;
      }
      event.preventDefault();
      capturePointer(wrapper, event);
      wrapper.style.cursor = "grabbing";
      drag = {
        id: event.pointerId,
        origin,
        position,
        playing: engine.getPlaybackState() === "playing",
      };
      if (!options.onSeek && drag.playing) {
        engine.pause();
      }
      seek(position, true);
    },
    { capture: true, signal },
  );

  wrapper.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || drag.id !== event.pointerId) {
        return;
      }
      const position = timeAt(event);
      if (position !== undefined && position !== drag.position) {
        drag.position = position;
        seek(position, true);
      }
    },
    { signal },
  );

  const end = (event: PointerEvent) => {
    if (
      drag?.id === event.pointerId &&
      (event.type !== "lostpointercapture" || event.target === wrapper)
    ) {
      finish(event.type !== "pointerup");
    }
  };
  wrapper.addEventListener("pointerup", end, { signal });
  wrapper.addEventListener("pointercancel", end, { signal });
  wrapper.addEventListener("lostpointercapture", end, { signal });
  return () => {
    if (signal.aborted) {
      return;
    }
    listeners.abort();
    restoreStyles();
    disableHandle();
    finish(true);
  };
}
