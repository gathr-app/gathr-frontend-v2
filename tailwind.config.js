import colors from "./colors";
import nativewindPreset from "nativewind/preset";

/** @type {import("tailwindcss").Config} */
const config = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [nativewindPreset],
  theme: {
    extend: {
      colors,
      fontFamily: {
        MABlackItalic: ["MABlackItalic", "sans-serif"]
      }
    },
  },
  plugins: [],
};
export default config;

