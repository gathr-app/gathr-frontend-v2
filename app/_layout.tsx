import React, { useState, useContext, createContext, useEffect, useRef, useCallback } from "react";
import { StackAnimationTypes } from "react-native-screens";
import { Stack, useRouter, useNavigationContainerRef, useLocalSearchParams, useGlobalSearchParams } from "expo-router";
import { StackActions } from "@react-navigation/native";
import auth from "@react-native-firebase/auth";
import "expo-dev-client";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { NotifierWrapper, Notifier, NotifierComponents } from "react-native-notifier";
import { configureReanimatedLogger, ReanimatedLogLevel } from "react-native-reanimated";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import AsyncStorage from "@react-native-async-storage/async-storage";

import "@/utils/interopCssHelper";
import "../global.css";
import { refreshAzureToken } from "@/utils/api/azure";
import { GlobalContextProps, IgGathrPostData, IsLoggedIn, UserProps } from "@/utils/interfaces";
import { InstagramProfileCache } from "@/utils/cache";
import { getFirestore } from "@react-native-firebase/firestore";
import { uploadFcm } from "@/utils/api/user";
import { GlobalData } from "@/utils/globalData";
import { JoinedOrgLoader } from "@/utils/api/org";
import { setUserFromAuthUser } from "@/utils/user";
import { AppState, AppStateStatus } from "react-native";
import { UpcomingEventPostLoader } from "@/utils/api/feed";
import { createEventAsync, deleteEventAsync, getCalendarPermissionsAsync, getDefaultCalendarAsync } from "expo-calendar";
import { createEventFromGathrPostData, findEventInCalendar } from "@/utils/helpers";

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
    });
  } else if (data.mode === "respondDelete") {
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
  }
};

messaging().setBackgroundMessageHandler(async (message) => {
  await handlePushBackgroundOperation(message);
});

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
  // navigation animation, usually set to "fade" or "default" (fade is used for intro screen, and none is used to
  // transition from the index.js screen to the auth.js screen if firebase auth not present)
  const [navigationAnimation, setNavigationAnimation] = useState<StackAnimationTypes>("none");
  const [navigationDismissDisabled, setNavigationDismissDisabled] = useState(false); // during loading screens, we sometimes need to stop the user from breaking loading flow by dismiss gestures
  const [isCreateOptionHidden, setIsCreateOptionHidden] = useState(false); // used to differentiate between user and creator mod by not providing create button
  const [appStates, setAppStates] = useState<{ current: AppStateStatus; last: AppStateStatus }>({
    current: "unknown",
    last: "unknown",
  });

  const router = useRouter();
  const navigationContainerRef = useNavigationContainerRef();

  const fcmInitUploaded = useRef(false); // the fcm must be uploaded only once per app open

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; } // do not do anything on mount
    if (router.canDismiss()) {
      navigationContainerRef.dispatch(StackActions.popToTop()); // when auth state changed, start from beginning of stack
    }
    if (isLoggedIn === "partial") { // firebase auth is successful but not azure
      const uid = auth().currentUser?.uid!;
      getFirestore().collection("users").doc(uid).get().then((doc) => {
        // if user had uninstalled app, we need to check from server whether onboarded
        // we know the user has onboarded if their doc exist and does not contain the "isInit" flag that is set by the onCreate server trigger
        router.replace(doc.exists && !doc.data()!.isInit ? "/userOnboarding1?hasConnectedBefore=true" : "userOnboarding0");
    });
    } else if (isLoggedIn === "yes") { // fully authenticated
      // the below to loaders are used across many views and need to be initialzed with email at root level
      InstagramProfileCache.setEmail(user.email);
      JoinedOrgLoader.setEmail(user.email);
      UpcomingEventPostLoader.setEmail(user.email);
      messaging().getInitialNotification().then((initMessage) => {
        if (initMessage === null) { // the app wasn't opened from a push notif so go to app as usual
          AsyncStorage.getItem("pref_isCreateOptionHidden", (_, isCreateOptionHidden_) => {
            setIsCreateOptionHidden(isCreateOptionHidden_ === "true");
            if (globalSearchParams.destination) { // deep link handling
              router.replace(decodeURIComponent(globalSearchParams.destination as string));
            } else {
              router.replace(isCreateOptionHidden_ === "true" ? "home" : "create");
            }  
          });
        } else { // the app was opened from a push notif so go to the relevent view now that we are authenticated
          handlePushNotif(initMessage, isLoggedIn);
        }
      });
    } else {
      router.replace("auth"); // need to authenticate firebase, will force azure re-auth
    }
    setTimeout(() => {
      setNavigationAnimation("default");
    }, 200); // after fade into home, reset animation
    // handle notification press when app opened from background state, updating isLoggedIn arg as needed
    const unsub1 = messaging().onNotificationOpenedApp((message) => { handlePushNotif(message, isLoggedIn); });
    const unsub2 = messaging().onMessage((message) => {
      handlePushBackgroundOperation(message);
      if (!message.notification?.title || !message.notification.body) return;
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
        const azureTokenResponse = await refreshAzureToken(); // if firebase auth present, do we have azure token?
        await setUserFromAuthUser(user, setUser, azureTokenResponse); // always use this function to set user details (3rd argument is optional)
        setNavigationAnimation("fade");
        if (azureTokenResponse === null) {
          return "partial";
        } else {
          return "yes";
        }
      } else {
        return null; // don't return "no" as the "no" state will be set by the auth listener below
      };
    }
    const onAppStart = async () => {
      const [isLoggedIn, _] = await Promise.all([
        prepareAuth(),
        new Promise((res) => setTimeout(res, 1000))
      ]);
      if (isLoggedIn !== null) {
        setIsLoggedIn(isLoggedIn);
      }
      removeAuthListener = auth().onAuthStateChanged((user_) => {
        if (user_ === null) { // track the sign out of the firebase auth user and go to auth screen
          setIsLoggedIn("no");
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

  const globalSearchParams = useGlobalSearchParams();

  const handlePushNotif = (message: FirebaseMessagingTypes.RemoteMessage, isLoggedIn_: IsLoggedIn) => {
    if (isLoggedIn_ !== "yes") return;
    const data = message.data;
    if (data === undefined) return;
    if (data.mode === "create" && typeof data.postId === "string") {
      GlobalData.notifPressCode = data.postId;
      router.dismissTo("create");
    } else if (data.mode === "respondCreate" || data.mode === "respondUpdate" || data.mode === "respondDelete") {
      InstagramProfileCache.getProfileById(data.igUserId as string).then((profileCache) => {
        if (profileCache === null) return;
        router.dismissTo("home");
        router.push({
          pathname: "home/orgPage",
          params: {
            filterType: "_org",
            filterKey: data.igUserId as string,
            username: profileCache.username,
            description: profileCache.bio,
            pfpUrl: profileCache.profilePicUrl ? encodeURI(profileCache.profilePicUrl) : profileCache.profilePicUrl,
            memberCount: profileCache.memberCount,
          }
        });
      });
    }
  };

  return (
    <GestureHandlerRootView>{/* React Native Gesture Handler */}
      <NotifierWrapper useRNScreensOverlay>{/* React Native Notifier (for banner notifications like create post success or errors)*/}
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
            <Stack.Screen name="(modals)/createPostFromIg" options={{ presentation: "modal" }} />{/* Orgs create post */}
            <Stack.Screen name="(onboarding)/orgOnboarding" options={{
              presentation: "modal",
              gestureEnabled: false
            }} />{/* Orgs onboard screen */}
            <Stack.Screen name="(modals)/viewMemberList" options={{ presentation: "modal" }} />
          </Stack>
        </GlobalContext.Provider>
      </NotifierWrapper>
    </GestureHandlerRootView>
  );
}

export default RootLayout;
