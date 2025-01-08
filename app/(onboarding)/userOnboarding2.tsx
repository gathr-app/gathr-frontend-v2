import { Text, useWindowDimensions, View, Linking, Alert } from "react-native";
import { Image } from "expo-image";
import { Icon } from "@rneui/themed";
import { CalendarType, EntityTypes, getCalendarPermissionsAsync, getCalendarsAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { useMemo, useRef, useState } from "react";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { useGlobalContext } from "../_layout";
import Carousel from "@/components/Carousel";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const i1 = require("@/assets/calendarTutorial/1.png");
const i2 = require("@/assets/calendarTutorial/2.png");
const i3 = require("@/assets/calendarTutorial/3.png");
const i4 = require("@/assets/calendarTutorial/4.png");
const i5 = require("@/assets/calendarTutorial/5.png");
const i6 = require("@/assets/calendarTutorial/6.png");
const i7 = require("@/assets/calendarTutorial/7.png");
const i8 = require("@/assets/calendarTutorial/8.png");
const imageSources = [i1, i2, i3, i4, i5, i6, i7, i8];

const UserOnboarding2 = () => {

  const [carouselIdx, setCarouselIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const { setIsLoggedIn } = useGlobalContext();
  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(7).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);
  const { width } = useWindowDimensions();
  const isAnyExchangeFound = useRef(false);

  const askOpenSettings = () => {
    Alert.alert(
      "Well, that's awkward...",
      "Gathr needs access to your calendar to connect you to events and organizations! Please grant access in Settings.",
      [
        { text: "Open Settings", onPress: () => {
          Linking.openSettings();
          setIsLoading(false);
        }, style: "default" },
        { text: "Continue Without Connecting", onPress: () => { setIsLoggedIn("yes"); }, style: "destructive" },
      ],
    );
  };

  const tryGetCalendar = async () => {
    let calendarId: string | undefined = undefined;
    const calendars = await getCalendarsAsync(EntityTypes.EVENT);
    calendarId = undefined;
    for (const calendar of calendars) {
      if (calendar.type === CalendarType.EXCHANGE) {
        isAnyExchangeFound.current = true;
        if (calendar.source.name.toLowerCase() === "uf") {
          calendarId = calendar.id;
          break;
        }
      }
    }
    if (calendarId) {
      setIsLoggedIn("yes");
    } else {
      couldNotFind();
    }
  };

  const couldNotFind = () => {
    Alert.alert(
      "Well, that's awkward...",
      isAnyExchangeFound.current ?
        "We found an Exchange account, but none named \"UF\". If you didn't set the description correctly, please set the Label of that account to UF." :
        "We couldn't find your UF account. Are you sure you added it using the steps above?",
      [
        { text: "Open Settings", onPress: () => {
          Linking.openURL("App-prefs:");
          setIsLoading(false);
        }, style: "default" },
        { text: "Close", onPress: () => { setIsLoading(false); }, style: "cancel" },
      ],
    );
  };

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground">
      <View className="mb-8" />
      <Carousel carouselIdx={carouselIdx} setCarouselIdx={setCarouselIdx} autoGap={false}>
        {imageSources.map((source, idx) =>
          <Image
            className="rounded-lg border border-white"
            key={idx}
            style={{width: width - 8, height: width - 8, marginHorizontal: 4}}
            source={source}
          />
        )}
      </Carousel>
      <View className="my-2 px-2 w-full items-center justify-start flex-row gap-[2]">
        {carouselSelectionIndication.map((isSelected, idx) =>
          <Icon
            key={idx}
            color={colors.appPrimary}
            name={isSelected ? "radio-button-checked" : "radio-button-unchecked"}
            size={isSelected ? 10 : 8}
            type="material"
          />
        )}
        <Text className="text-appPrimary font-light text-xs italic ml-auto">Swipe for screenshots!</Text>
      </View>
      <Text className="font-bold text-2xl text-appPrimary mt-2 mb-1 mx-6">Last step! Connect Your calendar.</Text>
      <View className="mx-6 mb-auto gap-[0.125rem]">
        <View className="flex-row">
          <Text className="text-appPrimary mr-1">&gt;</Text>
          <Text className="text-appPrimary" onPress={() => { Linking.openURL("App-prefs:"); }}>
            <Text className="text-appForeground">Open Settings</Text>
            {" and scroll down to "}
            <Text className="font-bold">Apps</Text>
          </Text>
        </View>
        <View className="flex-row">
          <Text className="text-appPrimary mr-1">&gt;</Text>
          <Text className="text-appPrimary">
            {"Go to "}
            <Text className="font-bold">Calendar</Text>
            {" > "}
            <Text className="font-bold">Calendar Accounts</Text>
            {" > "}
            <Text className="font-bold">Add Account</Text>
          </Text>
        </View>
        <View className="flex-row">
          <Text className="text-appPrimary mr-1">&gt;</Text>
          <Text className="text-appPrimary">
            {"Under "}
            <Text className="font-bold">Microsoft Exchange</Text>
            {", "}
            <Text className="underline">
              {"put "}
              <Text className="font-bold">UF</Text>
              {" under the Description"}
            </Text>
          </Text>
        </View>
        <View className="flex-row">
          <Text className="text-appPrimary mr-1">&gt;</Text>
          <Text className="text-appPrimary">
            {"Sign and click "}
            <Text className="font-bold">Save</Text>
          </Text>
        </View>
      </View>
      <PossiblyDisabledButton text="Check Connection" disabled={isLoading} action={async () => {
        setIsLoading(true);
        const currentPermission = await getCalendarPermissionsAsync();
        if (currentPermission.status === PermissionStatus.UNDETERMINED) {
          const newPermission = await requestCalendarPermissionsAsync();
          if (newPermission.granted) {
            await tryGetCalendar();
          } else {
            askOpenSettings();
          }
        } else if (currentPermission.status === PermissionStatus.DENIED) {
          askOpenSettings();
        } else {
          await tryGetCalendar();
        }
      }} />
    </FixedSafeAreaView>
  );
};
export default UserOnboarding2;