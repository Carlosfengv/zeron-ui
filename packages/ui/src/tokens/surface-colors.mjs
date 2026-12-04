import { referenceColors } from "./reference-colors.mjs";

const { neutral } = referenceColors;

export const surfaceColors = {
  base: { light: "#F6F8FB", dark: "#1B1B1B" },
  floating: { light: neutral[0], dark: neutral.optical[840] },
  raised: { light: "#F0F3F8", dark: "#292929" },
  popup: { light: neutral[0], dark: "#343434" },
  overlay: { light: neutral[0], dark: "#393939" },
  top: { light: neutral[0], dark: neutral[700] },
};
