// @ts-ignore
globalThis.RNFB_SILENCE_MODULAR_DEPRECATION_WARNINGS = true; // TODO: Migrate to modular firestore API when TS issue resolved - https://github.com/invertase/react-native-firebase/issues/8611

import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { Stack, useRouter, useNavigation, useNavigationContainerRef } from "expo-router";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Notifier, NotifierComponents, NotifierRoot } from "react-native-notifier";
import { StackAnimationTypes } from "react-native-screens";
// import { StatusBar } from "expo-status-bar";
import { CommonActions, DarkTheme, ThemeProvider } from "@react-navigation/native";
import * as SystemUI from "expo-system-ui";
// import * as NavigationBar from "expo-navigation-bar";
import { setAudioModeAsync } from "expo-audio";
import { BottomSheetModal,
  BottomSheetView,
  BottomSheetModalProvider } from "@gorhom/bottom-sheet";

import { goToBasePost } from "@/utils/api/feed";
import { uploadFcm } from "@/utils/api/user";
import { GlobalData } from "@/utils/globalData";
import { EventEmitHandler, getUniversityDomain, handlePushBackgroundOperation, withNavigationAnimation } from "@/utils/helpers";
import { GlobalContextProps, IsLoggedIn, UserProps } from "@/utils/interfaces";
import "@/utils/interopCssHelper";
import { setUserFromAuthUser } from "@/utils/user";
import { getFirestore } from "@react-native-firebase/firestore";
import "../global.css";
import { isReviewMode, shouldForceLatestVersion } from "@/utils/api/metadata";
import { LICENSED_DOMAINS } from "@/utils/constants";
import { loadAsync } from "expo-font";
import { TutorialOverlay } from "@/components/tutorialOverlay";
import colors from "@/colors";

const GlobalContext = createContext<GlobalContextProps | undefined>(undefined);

export const useGlobalContext: () => GlobalContextProps = () => {
  const context = useContext(GlobalContext);
  if (context === undefined) {
    throw new Error("useGlobalContext must be used within a GlobalContextProvider");
  }
  return context;
};

const formatDeepLinkIfNeeded = (deepLink: string | null): {
    path: string,
    params: Linking.QueryParams | null,
  } | null => {
  if (deepLink === null) return null;
  const editedPath = deepLink.replace("https://getgathr.app/", "gathr://"); // handle universal link same as deep link
  const allowedPaths = [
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
  parsedPath.path
  return {
    path: parsedPath.path,
    params: parsedPath.queryParams,
  };
};

SystemUI.setBackgroundColorAsync("transparent"); // workaround for expo router white flicker on transition with presentation: modal on android
setAudioModeAsync({ playsInSilentMode: true });

global.Buffer = require("buffer").Buffer;


const RootLayout: React.FC = () => {

  const router = useRouter();
  const navigation = useNavigation();
  const navigationContainerRef = useNavigationContainerRef();
  const resetToScreen = (screen: string) => {
    withNavigationAnimation(() => {
      navigationContainerRef.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [
            {
              name: "(tabs)",
              state: { routes: [{ name: screen }] },
            },
          ],
        })
      );
    }, "none");
  };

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
    orgId: null,
    orgShortName: null,
    orgFullName: null,
    orgPictureUrl: null,
    igUserId: null,
    igToken: null,
    igPictureUrl: null,
    igUsername: null,
    igDisplayName: null,
  });
  const [navigationDismissDisabled, setNavigationDismissDisabled] = useState(false); // during loading screens, we sometimes need to stop the user from breaking loading flow by dismiss gestures
  const [isCreateOptionShown, setIsCreateOptionShown] = useState(false); // used to differentiate between user and creator mod by not providing create button
  const [navigationAnimation, setNavigationAnimation] = useState<StackAnimationTypes>("default");

  const fcmInitUploaded = useRef(false); // the fcm must be uploaded only once per app open

  useEffect(() => {
    if (isLoggedIn === "unknown") { return; } // do not do anything on mount
    if (isLoggedIn === "no") {
      withNavigationAnimation(() => { router.dismissTo("auth"); }); // need to authenticate firebase
      return;
    }
    const uid = auth().currentUser!.uid!;
    getFirestore().collection("users").doc(uid).get().then((doc) => {
      // if user had uninstalled app, we need to check from server whether onboarded
      // we know the user has onboarded if their doc exist and does not contain the "isInit" flag that is set by the onCreate server trigger
      const isOnboarded = doc.exists() && !doc.data()!.isInit;
      if (!isOnboarded) {
        router.replace("userOnboarding");
      } else {
        messaging().getInitialNotification().then((initMessage) => {
          if (initMessage === null) { // the app wasn't opened from a push notif so go to app as usual
            AsyncStorage.getItem("pref_isCreateOptionShown", (_, isCreateOptionShown_) => {
              const isCreateOptionShownBool = isCreateOptionShown_ === "true";
              setIsCreateOptionShown(isCreateOptionShownBool);
              Linking.getInitialURL().then((url) => {
                const deepLink = formatDeepLinkIfNeeded(url);
                if (deepLink === null) {
                  const isLicensed = LICENSED_DOMAINS.includes(getUniversityDomain(user.email));
                  let isLicensedOrgOwner = false;
                  if (isLicensed && user.orgId) {
                    isLicensedOrgOwner = true;
                    setIsCreateOptionShown(true);
                    AsyncStorage.setItem("pref_isCreateOptionShown", "true");
                  }
                  withNavigationAnimation(() => { router.replace(isCreateOptionShownBool || isLicensedOrgOwner ? "create" : "home"); });
                } else {
                  GlobalData.deepLinkData = deepLink.params;
                  router.replace(deepLink.path);
                }
              });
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
          setTimeout(() => {
            handlePushNotif(message, isLoggedIn);
          }, 1000);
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
        await setUserFromAuthUser(user, setUser); // always use this function to set user details
        return "yes";
      } else {
        return null; // don't return "no" as the "no" state will be set by the auth listener below
      };
    }
    const onAppStart = async () => {
      const [isLoggedIn, isReview] = await Promise.all([
        prepareAuth(),
        isReviewMode(),
        loadAsync("MABlackItalic", require("@/assets/fonts/MontserratAlternates-BlackItalic.ttf")),
      ]);
      const forceUpdate = await shouldForceLatestVersion();
      if (forceUpdate) {
        withNavigationAnimation(() => { router.replace("breakingForceUpdate"); });
        return;
      }
      GlobalData.isReview = isReview;
      if (isLoggedIn !== null) {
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
    // if (Platform.OS === "android") {
    //   NavigationBar.setPositionAsync("absolute"); // edge-to-edge for android
    //   NavigationBar.setBackgroundColorAsync("transparent");
    //   NavigationBar.setButtonStyleAsync("dark");
    // }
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

  useEffect(() => {
    const unsub = EventEmitHandler.on("configureNavigationAnimation", (anim: StackAnimationTypes) => {
      setNavigationAnimation(anim);
    });
    return unsub;
  }, []);

  const handlePushNotif = (message: FirebaseMessagingTypes.RemoteMessage, isLoggedIn_: IsLoggedIn) => {
    if (isLoggedIn_ !== "yes") return;
    const data = message.data;
    if (data !== undefined) {
      if (data.mode === "create" && typeof data.igMediaId === "string") {
        GlobalData.notifPressCode = data.igMediaId;
        resetToScreen("create");
      } else if (data.mode === "postCreate" || data.mode === "postUpdate" || data.mode === "postGenericUpdate") {
        resetToScreen("home");
        goToBasePost(data.docId as string, user.email);
      } else {
        withNavigationAnimation(() => { router.replace("home"); });
      }
    } else {
      withNavigationAnimation(() => { router.replace("home"); });
    }
  };

  useEffect(() => { // deep link handling
    const sub = Linking.addEventListener("url", ({ url }) => {
      const handleDeepLinkIfNeededUrl = formatDeepLinkIfNeeded(url);
      if (handleDeepLinkIfNeededUrl !== null) {
        GlobalData.deepLinkData = handleDeepLinkIfNeededUrl.params;
        resetToScreen(handleDeepLinkIfNeededUrl.path);
      }
    })
    return () => { sub.remove(); };
  }, []);

  return (
    <>
      <ThemeProvider value = {{
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: colors.appBackground,
        }
      }}>
        <GestureHandlerRootView>{/* React Native Gesture Handler */}
          <BottomSheetModalProvider>
          <GlobalContext.Provider
            value={{
              isLoggedIn,
              setIsLoggedIn,
              user,
              setUser,
              navigationDismissDisabled,
              setNavigationDismissDisabled,
              isCreateOptionShown,
              setIsCreateOptionShown,
              navigationAnimation,
            }}
          >{/* Global access to important values and state */}
            <Stack
              screenOptions={{
                headerShown: false,
                animation: navigationAnimation,
                gestureEnabled: !navigationDismissDisabled,
              }}
              screenListeners={{
                transitionEnd: () => { setNavigationAnimation("default"); }
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="(modals)/igPostSelector" options={{ presentation: "modal" }} />
              <Stack.Screen name="(modals)/createPostWrapper" options={{ presentation: "modal" }} />
              <Stack.Screen name="(modals)/checkin" options={{ presentation: "modal" }} />
              <Stack.Screen name="(onboarding)/orgOnboarding" options={{ presentation: "modal", gestureEnabled: false }} />
              <Stack.Screen name="(modals)/viewMemberList" options={{ presentation: "modal" }} />
              <Stack.Screen name="(modals)/summaryIndividual" options={{ presentation: "modal" }} />
            </Stack>
            <TutorialOverlay />
            <NotifierRoot duplicateBehavior="proceed" useRNScreensOverlay />{/* React Native Notifier. useRNScreensOverlay allows notif to appear over iOS modal */}
          </GlobalContext.Provider>
          </BottomSheetModalProvider>
        </GestureHandlerRootView>
      </ThemeProvider>
    </>
  );
}

export default RootLayout;
