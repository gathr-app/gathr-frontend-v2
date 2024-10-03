import React from "react";
import Home from "@/assets/icons/home.svg";
import Create from "@/assets/icons/create.svg";
import Settings from "@/assets/icons/settings.svg";
import Instagram from "@/assets/icons/instagram.svg";
import Logout from "@/assets/icons/logout.svg";

import { SvgProps } from "react-native-svg";

export const Icons: { [key: string]: React.FC<SvgProps> | undefined } = {
    home: Home,
    create: Create,
    settings: Settings,
    instagram: Instagram,
    logout: Logout,
};

export const instagram = {
    INSTAGRAM_CLIENT_ID: "1289896682181359",
    INSTAGRAM_REDIRECT_URI: "https://getgathr.app/oauth",
    INSTAGRAM_PERMISSIONS: "instagram_business_basic",
};