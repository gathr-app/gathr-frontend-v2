import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { instagram } from "@/utils/constants";
import { handleError } from "@/utils/helpers";
import { InstagramOAuthResponse } from "@/utils/interfaces";

export const handleInstagramOauth = async (): Promise<InstagramOAuthResponse | null> => {
  try {
    const { INSTAGRAM_CLIENT_ID, INSTAGRAM_REDIRECT_URI, INSTAGRAM_PERMISSIONS } = instagram;
    const authUrl = `https://www.instagram.com/oauth/authorize?client_id=${INSTAGRAM_CLIENT_ID}&redirect_uri=${INSTAGRAM_REDIRECT_URI}&scope=${INSTAGRAM_PERMISSIONS}&response_type=code&enable_fb_login=0&force_authentication=1`;

    const browserResult = await WebBrowser.openBrowserAsync(authUrl, {
      showTitle: false,
      showInRecents: false,
      enableDefaultShareMenuItem: false,
      createTask: false, 
    });

    if (browserResult.type === "cancel" || browserResult.type === "dismiss") {
      return null;
    }

    return await new Promise((resolve) => {
      const subscription = Linking.addEventListener("url", async ({ url }: { url: string }) => {
        subscription.remove();

        try {
          const { searchParams } = new URL(url);
          const code = searchParams.get("code");

          if (!code) {
            const error_desc = searchParams.get("error_description");
            const error_reason = searchParams.get("error_reason");
            if (error_reason === "user_denied") {
              resolve(null);
            } else {
              throw new Error(error_desc ?? "Instagram sign-in request was rejected");
            }
          }

          const functions = getFunctions();
          const exchangeTokenFunc = httpsCallable(functions, "instagramExchangeToken");
          const tokenResult = await exchangeTokenFunc({ code });
          const tokenObj = tokenResult.data as InstagramOAuthResponse;

          if (tokenObj.error_message) {
            throw new Error(tokenObj.error_message);
          }

          resolve(tokenObj);
        } catch (error) {
          console.error("Error processing redirect:", error);
          handleError(error);
          resolve(null);
        }
      });

      setTimeout(() => {
        subscription.remove();
        resolve(null);
      }, 30000);
    });
  } catch (error) {
    console.error("Error in Instagram OAuth:", error);
    handleError(error);
    return null;
  } finally {
    WebBrowser.dismissBrowser();
  }
};