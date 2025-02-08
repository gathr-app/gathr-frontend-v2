/** @type {import("tailwindcss").Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        appPrimary: "#FFFFFF", // White
        appSecondary: "#898FAC", // Cool Gray
        appForeground: "#1974D0", // Azul
        appBackground2: "#1B1E23", // Eerie Black //"#101113", // Raisin Black
        appBackground: "#000000", // Black
        appDanger: "#A80A0A",
        appSuccess: "#1B7808",
      },
      fontFamily: {
        MABlackItalic: ["MABlackItalic", "sans-serif"]
      }
      // colors: {
      //   appPrimary: "#000000", // White
      //   appSecondary: "#898FAC", // Cool Gray
      //   appForeground: "#1974D0", // Azul
      //   appBackground2: "#E7EAE5", // Eerie Black //"#101113", // Raisin Black
      //   appBackground: "#FFFFFF", // Black
      //   appDanger: "#A80A0A",
      //   appSuccess: "#1B7808",
      // },
    },
  },
  plugins: [],
}

