import { Text, TouchableOpacity } from "react-native"
import React, { useState } from "react"
import { useRouter } from "expo-router";
import { Spinner } from "@/components/progress";
import { Icon } from "@rneui/themed";
import {
  exchangeCodeAsync,
  makeRedirectUri,
  useAuthRequest,
  useAutoDiscovery,
} from "expo-auth-session";
import auth from "@react-native-firebase/auth";

import { azure, INVITE_SENDER_ADDRESS } from "@/utils/constants";
import { useGlobalContext } from "@/app/_layout";
import { handleError } from "@/utils/helpers";
import { setItemAsync } from "expo-secure-store";
import { getCalendarPermissionsAsync, PermissionStatus } from "expo-calendar";
import { setUserFromAuthUser } from "@/utils/user";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const AzureSignIn = () => {

  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { setUser, setIsLoggedIn } = useGlobalContext();

  const discovery = useAutoDiscovery(
    `https://login.microsoftonline.com/${azure.TENANT_ID}/v2.0`,
  );
  // const redirectUri = makeRedirectUri({
  //   scheme: "gathr",
  //   path: "userOnboarding1",
  // });

  const redirectUri = "gathr://userOnboarding1";
  const clientId = azure.CLIENT_ID;

  const [request, , promptAsync] = useAuthRequest(
    {
      clientId,
      scopes: ["openid", "profile", "email", "offline_access", "Calendars.ReadWrite.Shared", "Mail.Send", "MailboxSettings.ReadWrite", "Mail.ReadWrite"],
      redirectUri,
      extraParams: {
        domain_hint: "ufl.edu",
      },
    },
    discovery,
  );

  return (
    <TouchableOpacity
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
                throw new Error("Failed to sign in");
              }
              const user = auth().currentUser;
              if (!user) {
                throw new Error("User not found");
              }
              await setUserFromAuthUser(user, setUser, tokenResponse);
              await setItemAsync("azureRefreshToken", azureRefreshToken);
              const { status } = await getCalendarPermissionsAsync();
              if (status === PermissionStatus.UNDETERMINED) {
                router.push("userOnboarding2");
              } else {
                setIsLoggedIn("yes");
              }
            } else {
              throw new Error(codeResponse.type);
            }
          } catch (error_) {
            const error = error_ as Error;
            if (error.message === "cancel" || error.message === "error") { // retarded error messages by Microsoft
              setIsLoading(false);
              return;
            }
            handleError(error);
            setIsLoading(false);
          }
        };
        handleAsync();
      }}
      className="relative flex-row mb-4 w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto"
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
    </TouchableOpacity>
  )
}

export default AzureSignIn;