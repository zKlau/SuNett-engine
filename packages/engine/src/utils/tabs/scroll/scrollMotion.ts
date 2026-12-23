import { ScrollLayoutConstants as constants } from "../../../constants/scrollLayoutConstants";
import type { Transport } from "../../../types/UI/scrollOptions";

export type ScrollMotionConfig = {
  playheadX: number;
  pixelsPerSecond: number;
  durationMs: number;
};

export class ScrollMotion {
  private readonly strip: HTMLElement;
  private readonly config: ScrollMotionConfig;
  private animation?: Animation;

  constructor(strip: HTMLElement, config: ScrollMotionConfig) {
    this.strip = strip;
    this.config = config;
  }

  update({ positionMs, playing, rate }: Transport): void {
    const now = this.timelineNow();
    if (!playing || now === undefined) {
      this.stop();
      this.strip.style.transform = this.transformAt(positionMs);
      return;
    }

    this.animation ??= this.strip.animate(
      {
        transform: [
          this.transformAt(0),
          this.transformAt(this.config.durationMs),
        ],
      },
      { duration: this.config.durationMs, fill: "both" },
    );
    if (this.animation.playbackRate !== rate) {
      this.animation.playbackRate = rate;
    }
    const drift = Math.abs(Number(this.animation.currentTime) - positionMs);
    if (this.animation.startTime === null || drift > constants.MAX_DRIFT_MS) {
      this.animation.startTime = now - positionMs / rate;
    }
  }

  stop(): void {
    this.animation?.cancel();
    this.animation = undefined;
  }

  private timelineNow(): number | undefined {
    const now = this.strip.ownerDocument.timeline?.currentTime;
    return typeof this.strip.animate === "function" && typeof now === "number"
      ? now
      : undefined;
  }

  private transformAt(ms: number): string {
    const { playheadX, pixelsPerSecond } = this.config;
    return `translate3d(${playheadX - (ms / 1000) * pixelsPerSecond}px, 0, 0)`;
  }
}
