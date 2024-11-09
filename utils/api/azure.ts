import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";

export const refreshAzureToken: () => Promise<TokenResponse | null> = async () => {

  try {
    console.log("A")
    const discovery = await fetchDiscoveryAsync("https://login.microsoftonline.com/common/v2.0");
    const refreshToken = await getItemAsync("azureRefreshToken");
    console.log(refreshToken)
    if (!refreshToken || !discovery) {
      return null;
    }
    console.log("b")
    const newTokenResponse = await refreshAsync(
      {
        clientId: azure.CLIENT_ID,
        refreshToken,
      },
      discovery
    );
    console.log("C")
    if (newTokenResponse.refreshToken && newTokenResponse.accessToken) {
      await setItemAsync("azureRefreshToken", newTokenResponse.refreshToken);
      return newTokenResponse;
    } else {
      return null;
    }
  } catch (error) {
    console.error(error)
    return null;
  }
};