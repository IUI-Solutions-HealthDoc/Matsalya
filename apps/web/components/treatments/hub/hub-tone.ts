import type { CSSProperties } from "react";

/** The hub's two colours as raw values, for the deck's CSS (highlight and glass cells) in globals.css. */
export const TONE = {
  pink: { c: "#8F3A62", soft: "#FCF1F5", edge: "#F6DCE6" },
  blue: { c: "#3F6F95", soft: "#EEF5FA", edge: "#D9E9F4" },
};

/** CSS variables for one colour: --c (strong), --soft, --edge. */
export function toneVars(blue: boolean): CSSProperties {
  const t = blue ? TONE.blue : TONE.pink;
  return { "--c": t.c, "--soft": t.soft, "--edge": t.edge } as CSSProperties;
}
