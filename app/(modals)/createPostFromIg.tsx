import { Text, TextInput, View, Platform, Image, useWindowDimensions, ScrollView } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { useGlobalContext } from "../_layout";
import { TagsPill } from "@/components/interestsPill";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags } from "@/utils/constants";
import { useRouter } from "expo-router";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const now = new Date();

const CreatePostFromIg = () => {

  //TODO: test date picker functionality on android

  const router = useRouter();

  const { height } = useWindowDimensions();
  const scrollHeight = useMemo(() => Math.floor(height / 3), [height]);

  const [eventTitle, setEventTitle] = useState("");
  const [startDate, setStartDate] = useState(new Date());
  const [isStartDateShown, setIsStartDateShown] = useState(false);
  const [endDate, setEndDate] = useState(new Date());
  const [isEndDateShown, setIsEndDateShown] = useState(false);
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(Array(tags.length).fill(false));

  const minEndDate = useMemo(() => new Date(startDate.getTime() + 15 * 60 * 1000), [startDate]);
  const isPostButtonDisabled = useMemo(() => eventTitle.trim().length === 0, [eventTitle]);

  useEffect(() => {
    if (startDate < now) {
      setStartDate(now);
    }
  }, [startDate]);
  useEffect(() => {
    if (endDate < minEndDate) {
      setEndDate(minEndDate);
    }
  }, [endDate]);
  useEffect(() => () => {
    delete tempData.igSelectedImageData;
    delete tempData.igId;
  }, []);

  const setDate = (setShown: React.Dispatch<React.SetStateAction<boolean>>, setDate: React.Dispatch<React.SetStateAction<Date>>, event: DateTimePickerEvent, date: Date | undefined) => {
    setShown(Platform.OS === "ios");
    if (date !== undefined) {
      setDate(date);
    }
  };

  const { tempData } = useGlobalContext();
  const { igSelectedImageData, igId } = tempData as {
    igSelectedImageData: string | undefined,
    igId: string | undefined,
  };
  if (!igSelectedImageData || !igId) { throw new Error("Undefined IG data"); }

  return (
    <View className="flex-1 bg-appBackground">
      <View className="bg-appBackground2 items-center justify-center p-4 mb-2">
        <Text className="text-appPrimary font-bold">New Post From Instagram</Text>
      </View>
      <View className="flex-row items-end p-4">
        <Image
          width={70}
          height={70}
          className="rounded-md mr-4"
          source={{
            uri: igSelectedImageData,
          }}
        />
        <View className="flex-1">
          <Text className="text-appPrimary text-xl font-bold my-1">Event Title:</Text>
          <TextInput
            className="bg-appBackground2 rounded text-appPrimary justify-center p-2"
            placeholder="GBM #1"
            value={eventTitle}
            onChangeText={setEventTitle}
            maxLength={100}
            placeholderTextColor={colors.appSecondary}
          />
        </View>
      </View>
      <View className=" flex-row items-center justify-between px-4 mb-2">
        <Text className="text-appPrimary text-lg">Start Date:</Text>
        <DateTimePicker
          value={startDate}
          onChange={(event, date) => { setDate(setIsStartDateShown, setStartDate, event, date); }}
          mode="datetime"
          accentColor={colors.appForeground}
          themeVariant="dark"
          minimumDate={now}
        />
      </View>
      <View className=" flex-row items-center justify-between px-4 mb-4">
        <Text className="text-appPrimary text-lg">End Date:</Text>
        <DateTimePicker
          value={endDate}
          onChange={(event, date) => { setDate(setIsEndDateShown, setEndDate, event, date); }}
          mode="datetime"
          accentColor={colors.appForeground}
          themeVariant="dark"
          minimumDate={minEndDate}
        />
      </View>
      <View className="px-4 flex-1">
        <Text className="text-appPrimary text-lg mb-2">Interests:</Text>
        <ScrollView>
          <View className="flex-row flex-wrap">
            {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag} setSelection={setTagSelectionState} />)}
          </View>
        </ScrollView>
      </View>
      <FixedSafeAreaView classes="w-full" disableTopSafeArea>
        <PossiblyDisabledButton
          isDisabled={isPostButtonDisabled}
          text="Post"
          action={async () => { router.dismiss(); }}
        />
      </FixedSafeAreaView>
    </View>
  )
}

export default CreatePostFromIg;