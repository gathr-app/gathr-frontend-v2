import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import "expo-dev-client";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { Stack, useGlobalSearchParams, useRouter } from "expo-router";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Notifier, NotifierComponents, NotifierRoot } from "react-native-notifier";
import { StackAnimationTypes } from "react-native-screens";
import { StatusBar } from "expo-status-bar";
import { DarkTheme, ThemeProvider } from "@react-navigation/native";
import { setBackgroundColorAsync } from "expo-system-ui";
import * as NavigationBar from 'expo-navigation-bar';

import { goToBasePost, UpcomingEventPostLoader } from "@/utils/api/feed";
import { JoinedOrgLoader } from "@/utils/api/org";
import { uploadFcm } from "@/utils/api/user";
import { InstagramProfileCache } from "@/utils/cache";
import { GlobalData } from "@/utils/globalData";
import { createEventFromGathrPostData, findEventInCalendar } from "@/utils/helpers";
import { GlobalContextProps, IsLoggedIn, UserProps } from "@/utils/interfaces";
import "@/utils/interopCssHelper";
import { setUserFromAuthUser } from "@/utils/user";
import { getFirestore } from "@react-native-firebase/firestore";
import { deleteEventAsync, getCalendarPermissionsAsync } from "expo-calendar";
import { AppState, AppStateStatus, View } from "react-native";
import "../global.css";
import { SearchManager } from "@/utils/api/search";
import { isReviewMode } from "@/utils/api/metadata";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const GlobalContext = createContext<GlobalContextProps | undefined>(undefined);

export const useGlobalContext: () => GlobalContextProps = () => {
  const context = useContext(GlobalContext);
  if (context === undefined) {
    throw new Error("useGlobalContext must be used within a GlobalContextProvider");
  }
  return context;
};

const formatDeepLinkIfNeeded = (deepLink: string | null): string | null => {
  if (deepLink === null) return null;
  const editedPath = deepLink.replace("https://getgathr.app/", "gathr://"); // handle universal link same as deep link
  const allowedPaths = [
    "settings",
    "home",
  ];
  const parsedPath = Linking.parse(editedPath);
  if (
    editedPath.slice(0, 12) !== "gathr://app/" ||
    parsedPath.hostname !== "app" ||
    parsedPath.path === null ||
    !allowedPaths.includes(parsedPath.path)
  ) {
    return null;
  }
  return editedPath.slice(11);
};

const handlePushBackgroundOperation = async (message: FirebaseMessagingTypes.RemoteMessage) => {
  const data = message.data as Record<string, string> | undefined;
  if (!data) return;
  if (data.mode === "respondCreate") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    await createEventFromGathrPostData({
      title: data.title,
      startDate: Number(data.startDate),
      endDate: Number(data.endDate),
      location: data.location,
      docId: data.docId,
    });
  } else if (data.mode === "respondUpdate") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    const oldEvt = await findEventInCalendar({
      title: data.oldTitle,
      startDate: Number(data.oldStart),
      endDate: Number(data.oldEnd),
      location: data.oldLocation,
    });
    if (oldEvt !== null) {
      await deleteEventAsync(oldEvt.id);
    }
    await createEventFromGathrPostData({
      title: data.title,
      startDate: Number(data.startDate),
      endDate: Number(data.endDate),
      location: data.location,
      docId: data.docId,
    });
  } else if (data.mode === "respondDelete") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    const oldEvt = await findEventInCalendar({
      title: data.oldTitle,
      startDate: Number(data.oldStart),
      endDate: Number(data.oldEnd),
      location: data.oldLocation,
      docId: data.docId,
    });
    if (oldEvt !== null) {
      await deleteEventAsync(oldEvt.id);
    }
  }
};

messaging().setBackgroundMessageHandler(async (message) => {
  await handlePushBackgroundOperation(message);
});

setBackgroundColorAsync("transparent"); // workaround for expo router white flicker on transition with presentation: modal on android

global.Buffer = require("buffer").Buffer;

const RootLayout: React.FC = () => {

  NavigationBar.setBackgroundColorAsync(colors.appBackground2); // sets navigation bar color on android

  const router = useRouter();
  const globalSearchParams = useGlobalSearchParams();

  // can be "unknown", "no", or "yes"
  // "unknown" is set initially
  // "no" means that there is no firebase auth user
  // "yes" means that there is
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
  });
  // navigation animation, usually set to "fade" or "default" (fade is used for intro screen, and none is used to
  // transition from the index.js screen to the auth.js screen if firebase auth not present)
  const [navigationAnimation, setNavigationAnimation] = useState<StackAnimationTypes>("none");
  const [navigationDismissDisabled, setNavigationDismissDisabled] = useState(false); // during loading screens, we sometimes need to stop the user from breaking loading flow by dismiss gestures
  const [isCreateOptionHidden, setIsCreateOptionHidden] = useState(true); // used to differentiate between user and creator mod by not providing create button
  const [appStates, setAppStates] = useState<{ current: AppStateStatus; last: AppStateStatus }>({
    current: "unknown",
    last: "unknown",
  });

  const fcmInitUploaded = useRef(false); // the fcm must be uploaded only once per app open

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; } // do not do anything on mount
    if (isLoggedIn === "no") {
      router.dismissTo("auth"); // need to authenticate firebase
      return;
    }
    // the below to loaders are used across many views and need to be initialzed with email at root level
    InstagramProfileCache.setEmail(user.email);
    JoinedOrgLoader.setEmail(user.email);
    UpcomingEventPostLoader.setEmail(user.email);
    SearchManager.setEmail(user.email);
    const uid = auth().currentUser!.uid!;
    getFirestore().collection("users").doc(uid).get().then((doc) => {
      // if user had uninstalled app, we need to check from server whether onboarded
      // we know the user has onboarded if their doc exist and does not contain the "isInit" flag that is set by the onCreate server trigger
      const isOnboarded = doc.exists && !doc.data()!.isInit;
      if (!isOnboarded) {
        setNavigationAnimation("default");
        router.replace("userOnboarding");
      } else {
        messaging().getInitialNotification().then((initMessage) => {
          if (initMessage === null) { // the app wasn't opened from a push notif so go to app as usual
            AsyncStorage.getItem("pref_isCreateOptionHidden", (_, isCreateOptionHidden_) => {
              const isCreateOptionHiddenBool = isCreateOptionHidden_ === "true" || !isCreateOptionHidden_; // true if not defined
              setIsCreateOptionHidden(isCreateOptionHiddenBool);
              let deepLink: string | null = null;
              const dest = globalSearchParams.destination;
              if (typeof dest === "string") {
                deepLink = formatDeepLinkIfNeeded(dest);
              }
              if (deepLink === null) {
                router.replace(isCreateOptionHiddenBool ? "home" : "create");
              } else {
                router.replace(deepLink);
              }
            });
          } else { // the app was opened from a push notif so go to the relevent view now that we are authenticated
            handlePushNotif(initMessage, isLoggedIn);
          }
        });
      }
    });
    // handle notification press when app opened from background state, updating isLoggedIn arg as needed
    const unsub1 = messaging().onNotificationOpenedApp((message) => { handlePushNotif(message, isLoggedIn); });
    const unsub2 = messaging().onMessage((message) => {
      handlePushBackgroundOperation(message);
      if (!message.notification?.title || !message.notification.body) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Notifier.showNotification({
        title: message.notification.title,
        description: message.notification.body,
        Component: NotifierComponents.Notification,
        componentProps: {
          titleStyle: {
            color: colors.appPrimary
          },
          descriptionStyle: {
            color: colors.appSecondary,
          },
          containerStyle: {
            backgroundColor: colors.appBackground2,
          },
        },
        onPress: () => {
          handlePushNotif(message, isLoggedIn);
        },
        duration: 7000
      });
    });
    return () => {
      unsub1();
      unsub2();
    };
  }, [isLoggedIn]);

  useEffect(() => {
    let removeAuthListener: (() => void) | undefined = undefined;
    const prepareAuth: () => Promise<IsLoggedIn | null> = async () => {
      const user = auth().currentUser; // is firebase user available (is logged in?)
      if (user !== null && user.email !== null) {
        await setUserFromAuthUser(user, setUser); // always use this function to set user details (3rd argument is optional)
        return "yes";
      } else {
        return null; // don't return "no" as the "no" state will be set by the auth listener below
      };
    }
    const onAppStart = async () => {
      const [isLoggedIn, isReview] = await Promise.all([
        prepareAuth(),
        isReviewMode()
      ]);
      GlobalData.isReview = isReview;
      if (isLoggedIn !== null) {
        setNavigationAnimation("fade");
        setIsLoggedIn(isLoggedIn);
      }
      removeAuthListener = auth().onAuthStateChanged((user_) => {
        if (user_ === null) { // track the sign out of the firebase auth user and go to auth screen
          setIsLoggedIn("no");
          fcmInitUploaded.current = false;
        } else {
          if (fcmInitUploaded.current) return; // the fcm must be uploaded only once per app open, work around for auth listener sometimes firing more than once
          fcmInitUploaded.current = true;
          messaging().getToken().then((newToken) => {
            uploadFcm(newToken);
          });
        }
      });
    };
    onAppStart();
    return () => {
      if (removeAuthListener !== undefined) {
        removeAuthListener();
      }
    };
  }, []);

  useEffect(() => {
    // subscribe to token refresh events as there is a rare chance tokens can be invalidated
    return messaging().onTokenRefresh(async (tok) => {
      await uploadFcm(tok);
    });
  }, []);

  useEffect(() => { // check app states, used in calendar to check permissions or in deep link checks
    const handleStateChange = (currentAppState: AppStateStatus) => {
      setAppStates({
        current: currentAppState,
        last: appStates.current,
      });
    };
    const subscription = AppState.addEventListener("change", handleStateChange);
    return () => { subscription.remove(); };
  }, [appStates]);

  const handlePushNotif = (message: FirebaseMessagingTypes.RemoteMessage, isLoggedIn_: IsLoggedIn) => {
    if (isLoggedIn_ !== "yes") return;
    const data = message.data;
    if (data === undefined) return;
    if (data.mode === "create" && typeof data.postId === "string") {
      GlobalData.notifPressCode = data.postId;
      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace("create");
    } else if (data.mode === "respondCreate" || data.mode === "respondUpdate") {
      goToBasePost(data.docId as string, user.email);
    }
  };

  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      const handleDeepLinkIfNeededUrl = formatDeepLinkIfNeeded(url);
      if (handleDeepLinkIfNeededUrl !== null) {
        if (router.canDismiss()) {
          router.dismissAll();
        }
        router.replace(handleDeepLinkIfNeededUrl);
      }
    })
    return () => { sub.remove(); };
  }, []);

  return (
    <>
      <StatusBar translucent />
      <ThemeProvider value = {{
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: colors.appBackground,
        }
      }}>
      <GestureHandlerRootView>{/* React Native Gesture Handler */}
        <GlobalContext.Provider
          value={{
            isLoggedIn,
            setIsLoggedIn,
            user,
            setUser,
            navigationAnimation,
            setNavigationAnimation,
            navigationDismissDisabled,
            setNavigationDismissDisabled,
            isCreateOptionHidden,
            setIsCreateOptionHidden,
            appStates,
          }}
        >{/* Global access to important values and state */}
          <Stack screenOptions={{
            headerShown: false,
            animation: navigationAnimation,
            gestureEnabled: !navigationDismissDisabled,
          }}>
            <Stack.Screen
              name="(modals)/createPostFromIg"
              listeners={({ navigation }) => ({ blur: () => navigation.goBack() })}
            />{/* Orgs create post */}
            <Stack.Screen name="(onboarding)/orgOnboarding" options={{
              presentation: "modal",
              gestureEnabled: false
            }} />{/* Orgs onboard screen */}
            <Stack.Screen name="(modals)/viewMemberList" options={{ presentation: "modal" }} />
            <Stack.Screen name="(modals)/summaryIndividual" options={{ presentation: "modal" }} />
          </Stack>
          <NotifierRoot duplicateBehavior="proceed" useRNScreensOverlay />
        </GlobalContext.Provider>
      </GestureHandlerRootView>
      </ThemeProvider>
    </>
  );
}

export default RootLayout;
