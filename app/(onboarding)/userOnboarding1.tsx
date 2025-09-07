import { View, Text, useWindowDimensions, TouchableOpacity, Platform, PermissionsAndroid, Alert, Linking } from "react-native";
import React, { useEffect, useRef, useState } from "react";
import Carousel, { CarouselRef } from "@/components/Carousel";
import { useRouter } from "expo-router";
import { getOnboardingImage } from "@/utils/helpers";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalContext } from "../_layout";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import PagerView from "react-native-pager-view";
import messaging from "@react-native-firebase/messaging"
import { requestCalendarPermissionsAsync, PermissionStatus } from "expo-calendar";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
} from "react-native-reanimated";


const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const PermissionRequestScreen: React.FC<{
  idx: number,
  pageIdx: number,
  heading: string,
  iconStr: keyof typeof MaterialIcons.glyphMap,
  text: string,
  denyStr: string
  requestFunc: () => Promise<boolean>,
  onComplete: () => void
}> = ({ idx, pageIdx, heading, iconStr, text, denyStr, requestFunc, onComplete }) => {

  const hasAsked = useRef(false);

  const iconOpacity = useSharedValue(0);
  const iconTranslateY = useSharedValue(20);
  const headingOpacity = useSharedValue(0);
  const headingTranslateY = useSharedValue(20);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(20);

  useEffect(() => {
    if (idx !== pageIdx) return;
    iconOpacity.value = withDelay(150, withTiming(1, { duration: 300 }));
    iconTranslateY.value = withDelay(150, withSpring(0));
    headingOpacity.value = withDelay(300, withTiming(1, { duration: 300 }));
    headingTranslateY.value = withDelay(300, withSpring(0));
    textOpacity.value = withDelay(450, withTiming(1, { duration: 300 }));
    textTranslateY.value = withDelay(450, withSpring(0));
  }, [pageIdx]);

  const iconStyle = useAnimatedStyle(() => ({
    opacity: iconOpacity.value,
    transform: [{ translateY: iconTranslateY.value }],
  }));

  const headingStyle = useAnimatedStyle(() => ({
    opacity: headingOpacity.value,
    transform: [{ translateY: headingTranslateY.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground">
      <View className="m-auto items-center">
        <Animated.View
          style={iconStyle}
          className="bg-appBackground2 p-6 rounded-full"
        >
          <MaterialIcons name={iconStr} size={50} color={colors.appPrimary} />
        </Animated.View>

        <Animated.Text
          style={headingStyle}
          className="text-2xl text-appPrimary font-bold mt-6"
        >
          {heading}
        </Animated.Text>

        <Animated.View style={textStyle} className="w-2/3">
          <Text className="text-appSecondary text-center mt-1 px-4 italic">
            {text}
          </Text>
        </Animated.View>
      </View>
      <TouchableOpacity
        className="bg-appForeground my-4 w-4/5 h-12 mx-auto items-center justify-center rounded-md"
        onPress={async () => {
          if (hasAsked.current) {
            onComplete();
            return;
          }
          hasAsked.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const granted = await requestFunc();
          if (!granted) {
            const settingsOpened = await new Promise<boolean>((res) => {
              Alert.alert(
                "Well, that's awkward...",
                denyStr,
                [
                  { text: "Open Settings", onPress: () => {
                    Linking.openSettings();
                    res(true);
                  }, style: "default" },
                  { text: "Cancel", onPress: () => { res(false); }, style: "cancel" },
                ],
              );
            });
            if (!settingsOpened) {
              onComplete();
            }
          } else {
            onComplete();
          }
        }}
      >
        <Text className="text-appPrimary">Continue</Text>
      </TouchableOpacity>
    </FixedSafeAreaView>
  )
}

const UserOnboarding1 = () => {

  const pagerRef = useRef<PagerView>(null);
  const [pageIdx, setPageIdx] = useState<0 | 1>(0);
  const router = useRouter();
  const { isCreateOptionShown } = useGlobalContext();

  return (
    <View className="flex-1">
      <PagerView
        ref={pagerRef}
        style={{ width: "100%", height: "100%" }}
        initialPage={0}
        scrollEnabled={false}
        collapsable={true}
      >
        <PermissionRequestScreen
          idx={0}
          pageIdx={pageIdx}
          heading="Enable Notifications"
          iconStr="notifications-active"
          text="Ever went to an event just to realize it was canceled? Don't worry, we got you covered."
          denyStr="Without Notifications, you won't be able to hear from events and organizations you care about! Please grant access in Settings."
          requestFunc={async () => {
            let messagingGranted: boolean;
            if (Platform.OS === "ios") {
              const messagingPermissions = await messaging().requestPermission();
              messagingGranted = messagingPermissions === messaging.AuthorizationStatus.AUTHORIZED;
            } else {
              const messagingPermissionsAndroid = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
              messagingGranted = messagingPermissionsAndroid === PermissionsAndroid.RESULTS.GRANTED;
            }
            return messagingGranted;
          }}
          onComplete={() => {
            pagerRef.current?.setPage(1);
            setPageIdx(1);
          }}
        />
        <PermissionRequestScreen
          idx={1}
          pageIdx={pageIdx}
          heading="Enable Calendar Access"
          iconStr="calendar-month"
          text="Add events with a single click. We'll take care of the rest!"
          denyStr="Without Calendar Access, you won't be able to add events! Please grant access in Settings."
          requestFunc={async () => {
            const calendarPermissions = await requestCalendarPermissionsAsync();
            return calendarPermissions.status === PermissionStatus.GRANTED;
          }}
          onComplete={() => {
            router.replace("(onboarding)/userOnboarding2");
          }}
        />
      </PagerView>
    </View>
  );
};

export default UserOnboarding1;
