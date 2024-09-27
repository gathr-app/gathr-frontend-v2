import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import * as WebBrowser from "expo-web-browser";
import { instagram } from "./constants";
import { handleError } from "./helpers";
import { InstagramOAuthResponse } from "./interfaces";

export const handleInstagramOauth: () => Promise<InstagramOAuthResponse | null> = async () => {
    try {
        const { INSTAGRAM_CLIENT_ID, INSTAGRAM_REDIRECT_URI, INSTAGRAM_PERMISSIONS } = instagram;
        const authUrl = `https://www.instagram.com/oauth/authorize?client_id=${INSTAGRAM_CLIENT_ID}&redirect_uri=${INSTAGRAM_REDIRECT_URI}&scope=${INSTAGRAM_PERMISSIONS}&response_type=code`;
        
        console.log(1)
        const result = await WebBrowser.openAuthSessionAsync(authUrl);
        if (result.type === "cancel") {
            return null;
        }
        if (result.type !== "success") {
            throw new Error("Failed to sign in with Instagram")
        }
        const { searchParams } = new URL(result.url);
        const code = searchParams.get("code");
        if (!code) {
            const error_desc = searchParams.get("error_description");
            const error_reason = searchParams.get("error_reason");
            if (error_reason === "user_denied") {
                return null;
            } else {
                throw new Error(error_desc ?? "Instagram sign-in request was rejected");
            }
        }
        console.log(3)
        const functions = getFunctions();
        const exchangeTokenFunc = httpsCallable(functions, "instagramExchangeToken");
        const tokenResult = await exchangeTokenFunc({ code: code });
        console.log(4)
        const tokenObj = tokenResult.data as InstagramOAuthResponse;
        console.log(tokenObj)
        if (tokenObj.error_message) {
            throw new Error(tokenObj.error_message);
        }
        return tokenObj;
    } catch (error) {
        handleError(error);
        return null;
    }
};

