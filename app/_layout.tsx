import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import "expo-dev-client";
import * as Haptics from "expo-haptics";
import { Stack, useGlobalSearchParams, useRouter } from "expo-router";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Notifier, NotifierComponents, NotifierRoot } from "react-native-notifier";
import { StackAnimationTypes } from "react-native-screens";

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

global.Buffer = require("buffer").Buffer;

const RootLayout: React.FC = () => {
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
  const [showScreenBlock, setShowScreenBlock] = useState(false); // react native context menu has bug where touchable components still actionable when the menu is visible

  const router = useRouter();

  const fcmInitUploaded = useRef(false); // the fcm must be uploaded only once per app open

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; } // do not do anything on mount
    if (isLoggedIn === "yes") { // firebase auth exists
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
          router.dismissTo("userOnboarding");
        } else {
          messaging().getInitialNotification().then((initMessage) => {
            if (initMessage === null) { // the app wasn't opened from a push notif so go to app as usual
              AsyncStorage.getItem("pref_isCreateOptionHidden", (_, isCreateOptionHidden_) => {
                const isCreateOptionHiddenBool = isCreateOptionHidden_ === "true" || !isCreateOptionHidden_; // true if not defined
                setIsCreateOptionHidden(isCreateOptionHiddenBool);
                if (globalSearchParams.destination) { // deep link handling
                  router.dismissTo(decodeURIComponent(globalSearchParams.destination as string));
                } else {
                  router.dismissTo(isCreateOptionHiddenBool ? "home" : "create");
                }
              });
            } else { // the app was opened from a push notif so go to the relevent view now that we are authenticated
              handlePushNotif(initMessage, isLoggedIn);
            }
          });
        }
      });
    } else {
      router.dismissTo("auth"); // need to authenticate firebase
    }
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

  const globalSearchParams = useGlobalSearchParams();

  const handlePushNotif = (message: FirebaseMessagingTypes.RemoteMessage, isLoggedIn_: IsLoggedIn) => {
    if (isLoggedIn_ !== "yes") return;
    const data = message.data;
    if (data === undefined) return;
    if (data.mode === "create" && typeof data.postId === "string") {
      GlobalData.notifPressCode = data.postId;
      router.dismissTo("create");
    } else if (data.mode === "respondCreate" || data.mode === "respondUpdate") {
      goToBasePost(data.docId as string, user.email);
    }
  };

  return (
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
          setShowScreenBlock,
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
          <Stack.Screen name="(modals)/summaryIndividual" options={{ presentation: "modal" }} />
        </Stack>
        {showScreenBlock && <View className="absolute bg-transparent w-screen h-screen" />}
        <NotifierRoot useRNScreensOverlay />
      </GlobalContext.Provider>
    </GestureHandlerRootView>
  );
}

export default RootLayout;
