import React from "react";
import Home from "@/assets/icons/home.svg"
import Settings from "@/assets/icons/settings.svg"
import { SvgProps } from "react-native-svg";

const Icons: { [key: string]: React.FC<SvgProps> | undefined } = {
    home: Home,
    settings: Settings
};

export default Icons;