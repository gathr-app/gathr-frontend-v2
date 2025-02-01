import React, { useState, useContext, createContext, useEffect } from "react";
import { StackAnimationTypes } from "react-native-screens";
import { Stack, useRouter, useNavigationContainerRef } from "expo-router";
import { StackActions } from "@react-navigation/native";
import auth from "@react-native-firebase/auth";
import "expo-dev-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { NotifierWrapper } from "react-native-notifier";
import { configureReanimatedLogger, ReanimatedLogLevel } from "react-native-reanimated";

import "@/utils/interopCssHelper";
import "../global.css";
import { refreshAzureToken } from "@/utils/api/azure";
import { GlobalContextProps, IgGathrPostData, IsLoggedIn, UserProps } from "@/utils/interfaces";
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
  // can be "unknown", "partial", "no", or "yes"
  // "unknown" is set initially
  // "partial" means that the firebase auth user exists, but the azure token is either expired or not found
  // "no" means that there is no firebase auth user (azure is not checked, and will be reauthenticated)
  // "yes" means that both the firebase auth user and valid azure auth token are found
  const [isLoggedIn, setIsLoggedIn] = useState<IsLoggedIn>("unknown"); // used for knowing if the user has logged in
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
  const [rootLoading, setRootLoading] = useState(true); // used for preparing the app on index.js initial screen
  // navigation animation, usually set to "fade" or "default" (fade is used for intro screen, and none is used to
  // transition from the index.js screen to the auth.js screen if firebase auth not present)
  const [navigationAnimation, setNavigationAnimation] = useState<StackAnimationTypes>("none");
  const [navigationDismissDisabled, setNavigationDismissDisabled] = useState(false); // during loading screens, we sometimes need to stop the user from breaking loading flow by dismiss gestures
  const [isCreateOptionHidden, setIsCreateOptionHidden] = useState(false); // used to differentiate between user and creator mod by not providing create button

  const router = useRouter();
  const navigationContainerRef = useNavigationContainerRef();

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; } // do not do anything on mount
    if (router.canDismiss()) {
      navigationContainerRef.dispatch(StackActions.popToTop()); // when auth state changed, start from beginning of stack
    }
    if (isLoggedIn === "partial") { // firebase auth is successful but not azure
      AsyncStorage.getItem("userOnboardingComplete", (_, userOnboardingComplete) => {
        if (userOnboardingComplete === "true") {
          router.replace("/userOnboarding1?hasConnectedBefore=true"); // has already onboarded (this can happen if user aborts azure auth after firebase auth)
        } else {
          const uid = auth().currentUser?.uid!;
          getFirestore().collection("users").doc(uid).get().then((doc) => {
            router.replace(doc.exists ? "/userOnboarding1?hasConnectedBefore=true" : "userOnboarding0"); // if user had uninstalled app, we need to check from server whether onboarded
          });
        }
      });
    } else if (isLoggedIn === "yes") {
      router.replace("home"); // fully authenticated
    } else {
      router.replace("auth"); // need to authenticate firebase, will force azure re-auth
    }
    setTimeout(() => {
      setNavigationAnimation("default");
    }, 200); // after fade into home, reset animation
  }, [isLoggedIn]);

  useEffect(() => { // used for sign out only, not sign in
    const removeAuthListener = auth().onAuthStateChanged((user) => {
      if (user === null) {
        setIsLoggedIn("no");
      }
    });
    return () => { removeAuthListener(); };
  }, []);

  useEffect(() => { // the azure token might expire anytime while user is using the app
    const interval = setInterval(() => {
      refreshAzureToken().then((tokenResponse) => { // attempt refresh, if failed then pop entire stack, re-auth azure, and go back home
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
    }, 1000 * 60 * 5); // refresh token every 5 minutes
    return () => { clearInterval(interval); };
  }, []);

  return (
    <GestureHandlerRootView> {/* React Native Gesture Handler*/}
      <NotifierWrapper useRNScreensOverlay> {/* React Native Notifier (for banner notifications like create post success or errors)*/}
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
        > {/* Global access to important values and state */}
          <Stack screenOptions={{
            headerShown: false,
            animation: navigationAnimation,
            gestureEnabled: !navigationDismissDisabled,
          }}>
            <Stack.Screen name="(modals)/createPostFromIg" options={{ presentation: "modal" }} /> {/* Orgs create post */}
            <Stack.Screen name="(onboarding)/orgOnboarding" options={{
              presentation: "modal",
              gestureEnabled: false
            }} /> {/* Orgs onboard screen */}
            <Stack.Screen name="(modals)/calendarReconnectHelp" options={{
              presentation: "modal",
              gestureEnabled: false,
            }} /> {/* On click calendar in bottom tab, check if permissions available, else pop this modal */}
          </Stack>
        </GlobalContext.Provider>
      </NotifierWrapper>
    </GestureHandlerRootView>
  );
}

export default RootLayout;
