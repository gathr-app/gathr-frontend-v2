import React, { useState, useContext, createContext, useEffect } from "react";
import { StackAnimationTypes } from "react-native-screens";
import { Stack, useRouter, useNavigationContainerRef } from "expo-router";
import { StackActions } from "@react-navigation/native";
import auth from "@react-native-firebase/auth";
import "expo-dev-client";
import { GlobalContextProps, IgGathrPostData, IsLoggedIn, UserProps } from "@/utils/interfaces";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { refreshAzureToken } from "@/utils/api/azure";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { NotifierWrapper } from "react-native-notifier";
import { configureReanimatedLogger, ReanimatedLogLevel } from "react-native-reanimated";
import "@/utils/interopCssHelper";

import "../global.css";
import { InstagramProfileCache } from "@/utils/cache";
import { getFirestore } from "@react-native-firebase/firestore";

const GlobalContext = createContext<GlobalContextProps | undefined>(undefined);

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

export const useGlobalContext: () => GlobalContextProps = () => {
  const context = useContext(GlobalContext);
  if (context === undefined) {
    throw new Error("useGlobalContext must be used within a GlobalContextProvider");
  }
  return context;
};

global.Buffer = require("buffer").Buffer;

const RootLayout: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState<IsLoggedIn>("unknown");
  const [user, setUser] = useState<UserProps>({
    name: "",
    email: "",
    gradYear: "",
    major: "",
    tags: [],
    following: [],
    igUserId: null,
    igToken: null,
    igPictureUrl: null,
    igUsername: null,
    igDisplayName: null,
    azureAccessToken: null,
    azureRefreshToken: null,
  });
  const [rootLoading, setRootLoading] = useState(true);
  const [navigationAnimation, setNavigationAnimation] = useState<StackAnimationTypes>("none");
  const [navigationDismissDisabled, setNavigationDismissDisabled] = useState(false);
  const [isCreateOptionHidden, setIsCreateOptionHidden] = useState(false);

  const router = useRouter();
  const navigationContainerRef = useNavigationContainerRef();

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; }
    if (router.canDismiss()) {
      navigationContainerRef.dispatch(StackActions.popToTop());
    }
    if (isLoggedIn === "partial") {
      AsyncStorage.getItem("userOnboardingComplete", (_, userOnboardingComplete) => {
        if (userOnboardingComplete === "true") {
          router.replace("/userOnboarding1?hasConnectedBefore=true");
        } else {
          const uid = auth().currentUser?.uid!;
          getFirestore().collection("users").doc(uid).get().then((doc) => {
            router.replace(doc.exists ? "/userOnboarding1?hasConnectedBefore=true" : "userOnboarding0");
          });
        }
      });
    } else if (isLoggedIn === "yes") {
      router.replace("home");
    } else {
      router.replace("auth");
    }
    setTimeout(() => {
      setNavigationAnimation("default");
    }, 200);
  }, [isLoggedIn]);

  useEffect(() => {
    const removeAuthListener = auth().onAuthStateChanged((user) => { // used for sign out only, not sign in
      if (user === null) {
        setIsLoggedIn("no");
      }
    });
    return () => { removeAuthListener(); };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshAzureToken().then((tokenResponse) => {
        if (tokenResponse === null) {
          setIsLoggedIn("partial");
        } else {
          setUser((current) => ({
            ...current,
            azureAccessToken: tokenResponse.accessToken,
            azureRefreshToken: tokenResponse.refreshToken!,
          }));
        }
      });
    }, 1000 * 60 * 5);
    return () => { clearInterval(interval); };
  }, []);

  return (
    <GestureHandlerRootView>
      <NotifierWrapper useRNScreensOverlay>
        <GlobalContext.Provider
          value={{
            isLoggedIn,
            setIsLoggedIn,
            user,
            setUser,
            rootLoading,
            setRootLoading,
            navigationAnimation,
            setNavigationAnimation,
            navigationDismissDisabled,
            setNavigationDismissDisabled,
            isCreateOptionHidden,
            setIsCreateOptionHidden,
          }}
        >
          <Stack screenOptions={{
            headerShown: false,
            animation: navigationAnimation,
            gestureEnabled: !navigationDismissDisabled,
          }}>
            <Stack.Screen name="(modals)/createPostFromIg" options={{ presentation: "modal" }} />
            <Stack.Screen name="(onboarding)/orgOnboarding" options={{
              presentation: "modal",
              gestureEnabled: false
            }} />
            <Stack.Screen name="(modals)/calendarReconnectHelp" options={{
              presentation: "modal",
              gestureEnabled: false,
            }} />
          </Stack>
        </GlobalContext.Provider>
      </NotifierWrapper>
    </GestureHandlerRootView>
  );
}

export default RootLayout;
