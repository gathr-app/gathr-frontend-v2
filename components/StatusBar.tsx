import React from "react";
import { StatusBar } from "expo-status-bar";

interface AppStatusBarProps {
  style?: "light" | "dark" | "auto";
  backgroundColor?: string;
}

const AppStatusBar: React.FC<AppStatusBarProps> = ({
  style = "dark",
  backgroundColor = "#ffffff",
}) => {
  return <StatusBar style={style} backgroundColor={backgroundColor} translucent />;
};

export default AppStatusBar;