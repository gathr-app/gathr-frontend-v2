/** @type {import("tailwindcss").Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        appPrimary: "#FFFFFF",
        appSecondary: "#8CA1B8",
        appForeground: "#1974D0",
        appBackground2: "#182538",
        appBackground: "#0D151F",
        appDanger: "#A80A0A",
        appSuccess: "#1B7808",
      },
      fontFamily: {
        MABlackItalic: ["MABlackItalic", "sans-serif"]
      }
    },
  },
  plugins: [],
}

