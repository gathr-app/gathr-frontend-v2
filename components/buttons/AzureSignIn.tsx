import { View, Text, Pressable } from "react-native"
import React, { useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Spinner } from "@/components/progress";
import { Icon } from "@rneui/themed";
import * as WebBrowser from "expo-web-browser";
import {
  exchangeCodeAsync,
  makeRedirectUri,
  useAuthRequest,
  useAutoDiscovery,
} from "expo-auth-session";

import { azure } from "@/utils/constants";
import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { setItemAsync } from "expo-secure-store";
const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const AzureSignIn = () => {

  const [isLoading, setIsLoading] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const router = useRouter();
  const { setUser, setIsLoggedIn } = useGlobalContext();

  const discovery = useAutoDiscovery(
    `https://login.microsoftonline.com/${azure.TENANT_ID}/v2.0`,
  );
  const redirectUri = makeRedirectUri({
    scheme: undefined,
    path: "userOnboarding1",
  });
  const clientId = azure.CLIENT_ID;

  // We store the JWT in here
  const [token, setToken] = useState<string | null>(null);

  // Request
  const [request, , promptAsync] = useAuthRequest(
    {
      clientId,
      scopes: ["openid", "profile", "email", "offline_access", "Calendars.ReadWrite.Shared", "Mail.Send"],
      redirectUri,
      extraParams: {
        domain_hint: "ufl.edu",
      },
    },
    discovery,
  );

  return (
    <Pressable
      disabled={!request || isLoading}
      onPress={() => {
        const handleAsync = async () => {
          if (!request || isLoading) { return; }
          setIsLoading(true);
          try {
            const codeResponse = await promptAsync();
            if (request && codeResponse.type === "success" && discovery) {
              const tokenResponse = await exchangeCodeAsync(
                {
                  clientId,
                  code: codeResponse.params.code,
                  extraParams: request.codeVerifier
                    ? { code_verifier: request.codeVerifier }
                    : undefined,
                  redirectUri,
                },
                discovery,
              );
              const azureAccessToken = tokenResponse.accessToken ?? null;
              const azureRefreshToken = tokenResponse.refreshToken ?? null;
              if (azureAccessToken === null || azureRefreshToken === null) {
                throw new Error("Failed to sign in")
              }
              setUser((current) => ({
                ...current,
                azureAccessToken,
                azureRefreshToken,
              }));
              setIsLoggedIn("yes");
              await setItemAsync("azureRefreshToken", azureRefreshToken);
            } else {
              throw new Error(codeResponse.type);
            }
          } catch (error) {
            handleError(error);
          } finally {
            setIsLoading(false);
          }
        };
        handleAsync();
      }}
      onPressIn={() => { setIsPressed(true); }}
      onPressOut={() => { setIsPressed(false); }}
      className={`relative flex-row mb-4 w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
    >
      {isLoading ?
        <Spinner /> :
        <>
          <Icon
            color={colors.appPrimary}
            name="calendar-month"
            size={25}
            type="material"
            containerStyle={{ position: "absolute", left: 15 }}
          />
          <Text className="text-appPrimary m-auto">Connnect Calendar</Text>
        </>
      }
    </Pressable>
  )
}

export default AzureSignIn;