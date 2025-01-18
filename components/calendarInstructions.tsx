import { View, Text, useWindowDimensions, Linking, Alert, ScrollView } from "react-native"
import React, { useMemo, useRef, useState } from "react"
import Carousel from "./Carousel";
import { Image } from "expo-image";
import { Icon } from "@rneui/themed";
import { useGlobalContext } from "@/app/_layout";
import { CalendarType, EntityTypes, PermissionStatus, getCalendarPermissionsAsync, getCalendarsAsync, requestCalendarPermissionsAsync } from "expo-calendar";
import PossiblyDisabledButton from "./buttons/PossiblyDisabledButton";
import { useRouter } from "expo-router";
import { CalendarLocalLoader } from "@/utils/calendar";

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

const CalendarInstructions: React.FC<{ isReconnectMode: boolean }> = ({ isReconnectMode }) => {

  const { width } = useWindowDimensions();
  const { setIsLoggedIn } = useGlobalContext();
  const router = useRouter();

  const [carouselIdx, setCarouselIdx] = useState(0);
  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(7).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);

  const askOpenSettings = () => {
    Alert.alert(
      "Well, that's awkward...",
      "Gathr needs access to your calendar to connect you to events and organizations! Please grant access in Settings.",
      [
        { text: "Open Settings", onPress: () => { Linking.openSettings(); }, style: "default" },
        isReconnectMode ?
          { text: "Cancel", onPress: () => {}, style: "cancel" } :
          { text: "Continue Without Connecting", onPress: () => { setIsLoggedIn("yes"); }, style: "destructive" },
      ],
    );
  };

  const couldNotFind = (isExchangeFound: boolean) => {
    Alert.alert(
      "Well, that's awkward...",
      isExchangeFound ?
        "We found an Exchange account, but none named \"UF\". If you didn't set the description correctly, please set the Label of that account to UF and try again." :
        "We couldn't find your UF account. Are you sure you added it correctly?",
      [
        { text: "Open Settings", onPress: () => { Linking.openURL("App-prefs:"); }, style: "default" },
        { text: "Close", onPress: () => {}, style: "cancel" },
      ],
    );
  };

  const onCheck = async () => {
    let [currentPermission, isExchangeFound] = await CalendarLocalLoader.getExtendedPermissionsAsync();
    if (currentPermission === "undetermined") {
      await requestCalendarPermissionsAsync();
      await onCheck();
    } else if (currentPermission === "denied") {
      askOpenSettings();
    } else if (currentPermission === "granted") {
      couldNotFind(isExchangeFound);
    } else if (currentPermission === "full") {
      if (isReconnectMode) {
        router.dismiss();
      } else {
        setIsLoggedIn("yes");
      }
    }
  }

  return (
    <>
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
      <ScrollView>
        <Text className="font-bold text-2xl text-appPrimary mt-2 mb-1 mx-6">{isReconnectMode ? "Connect your calendar to use this feature!" : "Last step! Connect Your calendar."}</Text>
        <View className="mx-6 gap-[0.125rem]">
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
      </ScrollView>
      <PossiblyDisabledButton text="Check Connection" disabled={false} action={onCheck} />
    </>
  )
}

export default CalendarInstructions;