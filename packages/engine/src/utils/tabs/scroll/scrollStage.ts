export type ScrollStage = {
  root: HTMLElement;
  strip: HTMLElement;
  remove: () => void;
};

export function createScrollStage(svg: SVGSVGElement): ScrollStage {
  const document = svg.ownerDocument;
  const root = document.createElement("div");
  root.dataset.sunettScrollStage = "true";
  root.style.position = "relative";
  root.style.overflow = "hidden";
  svg.before(root);

  const strip = document.createElement("div");
  strip.className = "scroll-strip";
  strip.style.position = "absolute";
  strip.style.top = "0";
  strip.style.left = "0";
  strip.style.pointerEvents = "none";
  strip.style.willChange = "transform";
  root.append(svg, strip);

  return {
    root,
    strip,
    remove: () => {
      root.replaceWith(svg);
    },
  };
}
