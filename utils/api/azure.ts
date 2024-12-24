import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";

export const refreshAzureToken: () => Promise<TokenResponse | null> = async () => {

  try {
    const discovery = await fetchDiscoveryAsync("https://login.microsoftonline.com/common/v2.0");
    const refreshToken = await getItemAsync("azureRefreshToken");
    if (!refreshToken || !discovery) {
      return null;
    }
    const newTokenResponse = await refreshAsync(
      {
        clientId: azure.CLIENT_ID,
        refreshToken,
      },
      discovery
    );
    if (newTokenResponse.refreshToken && newTokenResponse.accessToken) {
      await setItemAsync("azureRefreshToken", newTokenResponse.refreshToken);
      return newTokenResponse;
    } else {
      return null;
    }
  } catch (error) {
    return null;
  }
};