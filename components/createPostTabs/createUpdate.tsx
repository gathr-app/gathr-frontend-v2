import { View, Text, TextInput, ScrollView, Alert, Keyboard, Platform, TouchableOpacity } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import DateTimePicker, { DateTimePickerEvent, DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import PossiblyDisabledButton from "../buttons/PossiblyDisabledButton";
import { IgPostLoader } from "@/utils/api/instagram";
import { TagsPill } from "../interestsPill";
import { tags } from "@/utils/constants";
import { useRouter } from "expo-router";
import { IgGathrPostData } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { AttendanceCache } from "@/utils/cache";
import { createOrUpdatePost } from "@/utils/api/feed";
import * as Haptics from "expo-haptics";

const formatDateTime = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const timeFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  return {
    formattedDateStr: dateFormatter.format(date),
    formattedTimeStr: timeFormatter.format(date)
  };
};

const DateTimePickerView: React.FC<{
  value: Date,
  onChange: (event: DateTimePickerEvent, date: Date | undefined) => void,
  minimumDate?: Date
}> = ({ value, onChange, minimumDate }) => {
  if (Platform.OS === "ios") {
    return (
      <DateTimePicker
        value={value}
        onChange={onChange}
        mode="datetime"
        accentColor={colors.appForeground}
        themeVariant="dark"
        style={{ paddingHorizontal: 20 }}  // workaround https://github.com/react-native-datetimepicker/datetimepicker/issues/881
        onTouchStart={() => { Keyboard.dismiss(); }}
        minimumDate={minimumDate}
      />
    );
  }
  const { formattedDateStr, formattedTimeStr } = formatDateTime(value);
  return (
    <View className="flex-row gap-1">
      <TouchableOpacity className="bg-appBackground2 rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "date",
        onChange: onChange,
        minimumDate: minimumDate,
      })}>
        <Text className="text-appPrimary">{formattedDateStr}</Text>
      </TouchableOpacity>
      <TouchableOpacity className="bg-appBackground2 rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "time",
        onChange: onChange,
      })}>
        <Text className="text-appPrimary">{formattedTimeStr}</Text>
      </TouchableOpacity>
    </View>
  );
};

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const CreateUpdatePost: React.FC<{ textInputsDisabled: boolean }> = ({ textInputsDisabled }) => {

  const now = useRef(new Date()).current;
  const { navigationDismissDisabled, setNavigationDismissDisabled, user } = useGlobalContext();
  const igUserId = user.igUserId!;
  const orgId = user.orgId!;
  const postData = GlobalData.postData!;
  const { igPostData, gathrPostData } = postData;
  const { igMediaId, igCaption, igMediaUrls, igPermalink } = igPostData;

  const router = useRouter();

  const [eventTitle, setEventTitle] = useState(gathrPostData?.title ?? "");
  const [location, setLocation] = useState(gathrPostData?.location ?? "");
  //const [description, setDescription] = useState((gathrPostData?.description ? gathrPostData.description : igCaption) ?? "");
  const [updateMessage, setUpdateMessage] = useState("");
  const [startDate, setStartDate] = useState(gathrPostData?.startDate ? new Date(gathrPostData.startDate) : new Date());
  const [endDate, setEndDate] = useState(gathrPostData?.endDate ? new Date(gathrPostData.endDate) : new Date());
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(() => {
    if (gathrPostData?.tags) {
      const selectedTagSet = new Set(gathrPostData.tags);
      return tags.map((tag) => selectedTagSet.has(tag[0]));
    }
    return Array(tags.length).fill(false);
  });

  const isPostButtonDisabled = useMemo(() => eventTitle.trim().length === 0 || location.trim().length === 0, [eventTitle, location]);
  const isCreating = gathrPostData === null;

  useEffect(() => {
    const minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000);
    if (endDate < minEndDate) {
      setEndDate(minEndDate);
    }
  }, [startDate, endDate]);

  const setDate = (setDateState: React.Dispatch<React.SetStateAction<Date>>, event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setDateState(date);
    }
  };
  
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row items-end p-4">
          <Image
            className="rounded-md mr-4"
            source={{
              uri: igMediaUrls[0],
            }}
            style={{ width: 70, height: 70 }}
          />
          <View className="flex-1">
            <Text className="text-appPrimary text-xl font-bold my-1">Event Title:</Text>
            <TextInput
              className="bg-appBackground2 rounded text-appPrimary justify-center px-2 py-2 android:py-1"
              placeholder="GBM #1"
              value={eventTitle}
              onChangeText={setEventTitle}
              maxLength={100}
              placeholderTextColor={colors.appSecondary}
              editable={!textInputsDisabled}
            />
          </View>
        </View>
        
        <View className="flex-row items-center justify-between px-4 mb-2">
          <Text className="text-appPrimary font-semibold text-lg">Start Date:</Text>
          <DateTimePickerView
            value={startDate}
            onChange={(event, date) => { setDate(setStartDate, event, date); }}
          />
        </View>
        <View className="flex-row items-center justify-between px-4 mb-4">
          <Text className="text-appPrimary font-semibold text-lg">End Date:</Text>
          <DateTimePickerView
            value={endDate}
            onChange={(event, date) => { setDate(setEndDate, event, date); }}
            minimumDate={startDate}
          />
        </View>

        <View className="flex-row items-center justify-between px-4 mb-3">
          <Text className="text-appPrimary font-semibold text-lg mr-3">Location:</Text>
          <View className="flex-1">
            <TextInput
              className="bg-appBackground2 rounded text-appPrimary justify-center px-2 py-2 android:py-1"
              placeholder="Reitz G123"
              value={location}
              onChangeText={setLocation}
              maxLength={200}
              placeholderTextColor={colors.appSecondary}
              editable={!textInputsDisabled}
            />
          </View>
        </View>
        {/* <View className="px-4 mb-3">
          <Text className="text-appPrimary font-semibold text-lg mb-1">Description:</Text>
          <TextInput
            multiline
            className="bg-appBackground2 rounded text-appPrimary justify-center p-2 h-24"
            placeholder="Event postponed to tomorrow..."
            value={description}
            onChangeText={setDescription}
            maxLength={2500}
            placeholderTextColor={colors.appSecondary}
            editable={!textInputsDisabled}
          />
        </View> */}
        {gathrPostData !== null &&
          <View className="px-4 mb-3">
            <Text className="text-appPrimary font-semibold text-lg mb-1">Update Message:</Text>
            <TextInput
              multiline
              className="bg-appBackground2 rounded text-appPrimary px-2 py-2 android:py-1 h-24"
              placeholder="Event postponed to tomorrow..."
              value={updateMessage}
              onChangeText={setUpdateMessage}
              maxLength={1000}
              placeholderTextColor={colors.appSecondary}
              editable={!textInputsDisabled}
              textAlign="left"
              textAlignVertical="top"
            />
          </View>
        }
        <View className="px-4 flex-1 mb-2">
          <Text className="text-appPrimary font-semibold text-lg mb-1">Interests:</Text>
          <View className="flex-row flex-wrap">
            {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag[0]} icon={tag[1]} setSelection={setTagSelectionState} />)}
          </View>
        </View>
        {/* TODO: Automatic check-in */}
        {/* <View className="flex-row px-4 items-center mb-2">
          <View className="mr-auto">
            <Text className="text-appPrimary text-lg mb-[-0.25rem]">One-Tap Sign In</Text>
            <Text className="text-appSecondary italic text-sm" onPress={() => {
              Alert.alert("", "When enabed, users with Gathr installed can scan your attendance QR code to automatically check into your event. Those without the app installed will automatically be sent to a Google Form that we create for you. In either case, responses will be tracked automatically and aggregated over the semester.\nHowever, if you need to collect additional information apart from name and email at the time of checking in, it may be advisable to disable this option so that everyone is directed to your Google Form.",
                [{ text: "Got It", style: "cancel" }],
                { cancelable: true }
              );
            }}>Learn More</Text>
          </View>
          <Switch
            value={oneTapAttendanceEnabled}
            onChange={() => { setOneTapAttendanceEnabled(!oneTapAttendanceEnabled); }}
            trackColor={{true: colors.appForeground, false: colors.appBackground2}}
          />
        </View> */}
      </ScrollView>
      <View className="w-full">
        <PossiblyDisabledButton
          isDanger={false}
          disabled={isPostButtonDisabled || navigationDismissDisabled || (
            !isCreating && (
              eventTitle === gathrPostData.title &&
              startDate.getTime() === gathrPostData.startDate &&
              endDate.getTime() === gathrPostData.endDate &&
              location === gathrPostData.location
            )
          )}
          text={isCreating ? "Post" : "Update"}
          action={async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            if (startDate < now) {
              Alert.alert("Invalid Start Date", "Start Date cannot be in the past.",
                [{ text: "Got It", style: "cancel" }],
                { cancelable: true }
              );
              return;
            }
            const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]).map((t) => t[0]);
            if (selectedTags.length > 5) {
              Alert.alert("Whoa, slow down there...", "At most 5 interests can be chosen.",
                [{ text: "Got It", style: "cancel" }],
                { cancelable: true }
              );
              return;
            }
            setNavigationDismissDisabled(true);
            await new Promise((resolve) => setTimeout(resolve, 2000));
            const docId = await createOrUpdatePost(isCreating ? "create" : "update", `instagram_${igMediaId}`, eventTitle, igCaption, igMediaUrls, startDate.getTime(), endDate.getTime(), location, selectedTags, igPermalink, updateMessage);
            if (docId === null) return;
            const newattendanceItem = await AttendanceCache.fetchAttendanceItem(docId, true);
            const newPosts: IgGathrPostData[] = IgPostLoader.postData.map((post) => {
              if (post.igPostData.igMediaId === igMediaId) {
                return {
                  igPostData: post.igPostData,
                  gathrPostData: {
                    orgId: orgId,
                    mediaId: `instagram_${igMediaId}`,
                    title: eventTitle,
                    description: igCaption,
                    mediaUrls: igMediaUrls,
                    startDate: startDate.getTime(),
                    endDate: endDate.getTime(),
                    location: location,
                    tags: selectedTags,
                    permalink: igPermalink,
                    docId: docId,
                  },
                  attendanceItem: newattendanceItem,
                }
              }
              return post;
            });
            IgPostLoader.postData = newPosts;
            GlobalData.writePostFlag = isCreating ? "create" : "update";
            router.dismiss();
            setNavigationDismissDisabled(false);
          }}
        />
      </View>
    </>
  )
}

export default CreateUpdatePost;