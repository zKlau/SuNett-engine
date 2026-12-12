/**
 * @jest-environment jsdom
 */
import {
  defineTheme,
  mergeThemes,
  resolveLabelFontSize,
} from "../src/theme/theme";
import { applyTheme, clearTheme } from "../src/theme/themeDom";

describe("defineTheme", () => {
  it("maps every supported field to its CSS variable", () => {
    const theme = defineTheme({
      colors: {
        fg: "#111",
        muted: "#666",
        noteFg: "#111",
        noteBg: "#fff",
        string: "#222",
        barline: "#333",
        rest: "#555",
        accent: "#c084fc",
      },
      fonts: {
        noteFamily: "JetBrains Mono, monospace",
        labelFamily: "system-ui",
        labelSize: 13,
      },
      opacity: { string: 0.7, barline: 0.9, effect: 0.8 },
      lines: { stringWidth: 2 },
    });

    expect(theme.variables).toEqual({
      "--sunett-color-fg": "#111",
      "--sunett-color-muted": "#666",
      "--sunett-color-note-fg": "#111",
      "--sunett-color-note-bg": "#fff",
      "--sunett-color-string": "#222",
      "--sunett-color-barline": "#333",
      "--sunett-color-rest": "#555",
      "--sunett-color-accent": "#c084fc",
      "--sunett-font-note": "JetBrains Mono, monospace",
      "--sunett-font-label": "system-ui",
      "--sunett-font-label-size": "13px",
      "--sunett-string-opacity": "0.7",
      "--sunett-barline-opacity": "0.9",
      "--sunett-effect-opacity": "0.8",
      "--sunett-string-width": "2",
    });
  });

  it("accepts a string CSS length for stringWidth", () => {
    expect(defineTheme({ lines: { stringWidth: "0.5px" } }).variables).toEqual({
      "--sunett-string-width": "0.5px",
    });
  });

  it("carries the string-spacing clamp bounds in sizing", () => {
    const theme = defineTheme({
      sizing: { stringSpacing: 40, minStringSpacing: 12, maxStringSpacing: 48 },
    });

    expect(theme.sizing).toEqual({
      stringSpacing: 40,
      minStringSpacing: 12,
      maxStringSpacing: 48,
    });
  });

  it("carries the note font-size ceiling in sizing", () => {
    const theme = defineTheme({
      sizing: { noteFontSize: 12, maxNoteFontSize: 30 },
    });

    expect(theme.sizing).toEqual({ noteFontSize: 12, maxNoteFontSize: 30 });
  });

  it("omits fields that were not provided", () => {
    const theme = defineTheme({ colors: { fg: "#111" } });

    expect(theme.variables).toEqual({ "--sunett-color-fg": "#111" });
  });

  it("keeps individual string colors outside the CSS variable map", () => {
    const theme = defineTheme({
      colors: { stringByIndex: { 0: "#f00", 5: "#00f" } },
    });

    expect(theme.variables).toEqual({});
    expect(theme.stringByIndex).toEqual({ 0: "#f00", 5: "#00f" });
  });

  it("produces an empty map for an empty input", () => {
    expect(defineTheme({}).variables).toEqual({});
  });

  it("ignores explicitly undefined fields", () => {
    const theme = defineTheme({ colors: { fg: "#111", accent: undefined } });

    expect(theme.variables).toEqual({ "--sunett-color-fg": "#111" });
  });

  it("stringifies numeric opacity", () => {
    const theme = defineTheme({ opacity: { string: 0 } });

    expect(theme.variables).toEqual({ "--sunett-string-opacity": "0" });
  });

  it("treats a numeric labelSize as px and a string as a raw length", () => {
    expect(defineTheme({ fonts: { labelSize: 14 } }).variables).toEqual({
      "--sunett-font-label-size": "14px",
    });
    expect(defineTheme({ fonts: { labelSize: "1rem" } }).variables).toEqual({
      "--sunett-font-label-size": "1rem",
    });
  });

  it("keeps sizing off the variable map and on its own field", () => {
    const theme = defineTheme({
      sizing: { noteFontSize: 18, stringSpacing: 22 },
    });

    expect(theme.variables).toEqual({});
    expect(theme.sizing).toEqual({ noteFontSize: 18, stringSpacing: 22 });
  });

  it("leaves sizing undefined when not provided or empty", () => {
    expect(defineTheme({}).sizing).toBeUndefined();
    expect(defineTheme({ sizing: {} }).sizing).toBeUndefined();
    expect(
      defineTheme({ sizing: { noteFontSize: undefined } }).sizing,
    ).toBeUndefined();
  });

  it("keeps only the sizing keys that were set", () => {
    expect(defineTheme({ sizing: { noteFontSize: 18 } }).sizing).toEqual({
      noteFontSize: 18,
    });
  });
});

describe("resolveLabelFontSize", () => {
  it("reads a plain px length as a number", () => {
    expect(
      resolveLabelFontSize(defineTheme({ fonts: { labelSize: 14 } })),
    ).toBe(14);
    expect(
      resolveLabelFontSize(defineTheme({ fonts: { labelSize: "18px" } })),
    ).toBe(18);
  });

  it("reads a unitless number", () => {
    expect(
      resolveLabelFontSize(defineTheme({ fonts: { labelSize: "12" } })),
    ).toBe(12);
  });

  it("returns undefined for non-px lengths and unset sizes", () => {
    expect(
      resolveLabelFontSize(defineTheme({ fonts: { labelSize: "1rem" } })),
    ).toBeUndefined();
    expect(resolveLabelFontSize(defineTheme({}))).toBeUndefined();
  });
});

describe("mergeThemes", () => {
  it("lets later themes win per variable", () => {
    const base = defineTheme({ colors: { fg: "#111", accent: "#f00" } });
    const override = defineTheme({ colors: { accent: "#0f0" } });

    expect(mergeThemes(base, override).variables).toEqual({
      "--sunett-color-fg": "#111",
      "--sunett-color-accent": "#0f0",
    });
  });

  it("returns an empty theme when given nothing", () => {
    expect(mergeThemes().variables).toEqual({});
  });

  it("merges sizing per key, later themes winning", () => {
    const base = defineTheme({
      sizing: { noteFontSize: 12, stringSpacing: 16 },
    });
    const override = defineTheme({ sizing: { noteFontSize: 20 } });

    expect(mergeThemes(base, override).sizing).toEqual({
      noteFontSize: 20,
      stringSpacing: 16,
    });
  });

  it("merges individual string colors per index, later themes winning", () => {
    const base = defineTheme({
      colors: { stringByIndex: { 0: "#f00", 5: "#00f" } },
    });
    const override = defineTheme({
      colors: { stringByIndex: { 5: "#0f0" } },
    });

    expect(mergeThemes(base, override).stringByIndex).toEqual({
      0: "#f00",
      5: "#0f0",
    });
  });

  it("leaves merged sizing undefined when no theme sets it", () => {
    expect(
      mergeThemes(defineTheme({}), defineTheme({})).sizing,
    ).toBeUndefined();
  });
});

describe("applyTheme", () => {
  it("writes the variables onto the element", () => {
    const element = document.createElement("div");

    applyTheme(defineTheme({ colors: { fg: "#111" } }), element);

    expect(element.style.getPropertyValue("--sunett-color-fg")).toBe("#111");
  });

  it("clearTheme removes previously applied variables", () => {
    const element = document.createElement("div");
    applyTheme(
      defineTheme({ colors: { fg: "#111", accent: "#0f0" } }),
      element,
    );

    clearTheme(element);

    expect(element.style.getPropertyValue("--sunett-color-fg")).toBe("");
    expect(element.style.getPropertyValue("--sunett-color-accent")).toBe("");
  });
});
