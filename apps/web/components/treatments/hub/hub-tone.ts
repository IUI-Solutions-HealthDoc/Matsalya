import type { CSSProperties } from "react";

/** The hub's two colours as raw values, for the deck's CSS (highlight and cells) in globals.css. */
export const TONE = {
  pink: { c: "#8F3A62", soft: "#FCF1F5", edge: "#F6DCE6", cell: "rgb(217 138 173 / 0.55)" },
  blue: { c: "#3F6F95", soft: "#EEF5FA", edge: "#D9E9F4", cell: "rgb(127 169 204 / 0.55)" },
};

/** CSS variables for one colour: --c (strong), --soft, --edge, --cell (cell outline). */
export function toneVars(blue: boolean): CSSProperties {
  const t = blue ? TONE.blue : TONE.pink;
  return { "--c": t.c, "--soft": t.soft, "--edge": t.edge, "--cell": t.cell } as CSSProperties;
}
