import { Text, TextInput, View, Platform, Image, useWindowDimensions, ScrollView, TouchableOpacity, Alert } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { useGlobalContext } from "../_layout";
import { TagsPill } from "@/components/interestsPill";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags } from "@/utils/constants";
import { useRouter } from "expo-router";
import { IgGathrPostData } from "@/utils/interfaces";
import { Icon } from "@rneui/base";
import ContextMenu from "react-native-context-menu-view";
import { createOrUpdatePost, deletePost } from "@/utils/api/feed";
import { IgPostLoader } from "@/utils/api/instagram";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getUniversityDomain } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const CreatePostFromIg = () => {

  //TODO: test date picker functionality on android

  const now = useRef(new Date()).current;
  const { tempData, navigationDismissDisabled, setNavigationDismissDisabled, user } = useGlobalContext();
  const { igUserId } = user;
  if (igUserId === null) { return <></>; }
  const { igSelectedImageData, postData, igPostLoader } = tempData as {
    igSelectedImageData: string | undefined,
    postData: IgGathrPostData,
    igPostLoader: IgPostLoader,
  };
  const { igPostData, gathrPostData } = postData
  const { igId, igCaption, igMediaUrl, igPermalink } = igPostData;
  if (!igSelectedImageData || !igId) { return <></>; }

  const router = useRouter();

  const [eventTitle, setEventTitle] = useState(gathrPostData?.title ?? "");
  const [location, setLocation] = useState(gathrPostData?.location ?? "");
  const [startDate, setStartDate] = useState(gathrPostData?.startDate ? new Date(gathrPostData.startDate) : new Date());
  const [endDate, setEndDate] = useState(gathrPostData?.endDate ? new Date(gathrPostData.endDate) : new Date());
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>((() => {
    if (gathrPostData?.tags) {
      const selectedTagSet = new Set(gathrPostData.tags);
      return tags.map((tag) => selectedTagSet.has(tag));
    }
    return Array(tags.length).fill(false);
  })());

  const isPostButtonDisabled = useMemo(() => eventTitle.trim().length === 0 || location.trim().length === 0, [eventTitle, location]);

  useEffect(() => {
    let minEndDate;
    if (startDate < now) {
      setStartDate(now);
      minEndDate = new Date(now.getTime() + 15 * 60 * 1000)
    } else {
      minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000)
    }
    if (endDate < minEndDate) {
      setEndDate(minEndDate);
    }
  }, [startDate, endDate]);
  useEffect(() => () => {
    delete tempData.igSelectedImageData;
    delete tempData.postData;
  }, []);
  useEffect(() => {
    AsyncStorage.setItem("userOnboardingComplete", "false");
  }) // TODO: remove this

  const setDate = (setDate: React.Dispatch<React.SetStateAction<Date>>, event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setDate(date);
    }
  };

  return (
    <View className="flex-1 bg-appBackground" pointerEvents={navigationDismissDisabled ? "none" : "auto"}>
      <View className="relative bg-appBackground2 items-center justify-center p-4 mb-2">
        <Text className="text-appPrimary font-bold">{gathrPostData === null ? "New Event From Instagram" : "Update Event"}</Text>
        <TouchableOpacity
          disabled={navigationDismissDisabled}
          className="absolute left-0 top-1/2 pt-1 px-2"
          onPress={() => { router.dismiss(); }}
        >
          <Icon
            color={colors.appPrimary}
            name="arrow-back-ios-new"
            size={25}
            type="material"
          />
        </TouchableOpacity>
        {gathrPostData !== null &&
          <ContextMenu
            actions={[
              { title: "Cancel Event", destructive: true }
            ]}
            className="absolute right-0 top-1/2 pt-1 px-2"
            dropdownMenuMode
            onPress={() => {
              Alert.alert(
                `Cancel ${gathrPostData.title}?`,
                "Your post will no longer appear on Gathr, and all members will be notified of the cancellation.",
                [
                  { text: "Do Not Cancel", onPress: () => { }, style: "cancel" },
                  { text: "Cancel", onPress: () => {
                    setNavigationDismissDisabled(true);
                    deletePost(igId).then(() => {
                      const newPosts: IgGathrPostData[] = igPostLoader.postData.map((post) => {
                        if (post.igPostData.igId === igId) {
                          return {
                            igPostData: post.igPostData,
                            gathrPostData: null,
                          }
                        }
                        return post;
                      });
                      igPostLoader.postData = newPosts;
                      tempData.writePostFlag = "delete";
                      router.dismiss();
                      setNavigationDismissDisabled(false);
                    });
                  }, style: "destructive" }
                ]
              );
            }}
          >
            <Icon
              color={colors.appPrimary}
              name="more-vert"
              size={25}
              type="material"
            />
          </ContextMenu>
        }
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
      <View className="flex-row items-center justify-between px-4 mb-2">
        <Text className="text-appPrimary text-lg">Start Date:</Text>
        <DateTimePicker
          value={startDate}
          onChange={(event, date) => { setDate(setStartDate, event, date); }}
          mode="datetime"
          accentColor={colors.appForeground}
          themeVariant="dark"
          minimumDate={now}
        />
      </View>
      <View className="flex-row items-center justify-between px-4 mb-4">
        <Text className="text-appPrimary text-lg">End Date:</Text>
        <DateTimePicker
          value={endDate}
          onChange={(event, date) => { setDate(setEndDate, event, date); }}
          mode="datetime"
          accentColor={colors.appForeground}
          themeVariant="dark"
          minimumDate={startDate}
          style={{ paddingHorizontal: 20 }} // workaround https://github.com/react-native-datetimepicker/datetimepicker/issues/881
        />
      </View>
      <View className="flex-row items-center justify-between px-4 mb-4">
        <Text className="text-appPrimary text-lg mr-3">Location:</Text>
        <View className="flex-1">
          <TextInput
            className="bg-appBackground2 rounded text-appPrimary justify-center p-2"
            placeholder="Reitz G123"
            value={location}
            onChangeText={setLocation}
            maxLength={100}
            placeholderTextColor={colors.appSecondary}
          />
        </View>
      </View>
      <View className="px-4 flex-1">
        <Text className="text-appPrimary text-lg mb-2">Interests:</Text>
        <ScrollView>
          <View className="flex-row flex-wrap">
            {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag} setSelection={setTagSelectionState} />)}
          </View>
        </ScrollView>
      </View>
      <FixedSafeAreaView className="w-full" disableTopSafeArea>
        <PossiblyDisabledButton
          disabled={isPostButtonDisabled || navigationDismissDisabled}
          text={gathrPostData === null ? "Post" : "Update"}
          action={async () => {
            setNavigationDismissDisabled(true);
            const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]);
            await createOrUpdatePost(gathrPostData === null ? "create" : "update", igId, eventTitle, igCaption, igMediaUrl, startDate.getTime(), endDate.getTime(), location, selectedTags, igPermalink);
            const newPosts: IgGathrPostData[] = igPostLoader.postData.map((post) => {
              if (post.igPostData.igId === igId) {
                return {
                  igPostData: post.igPostData,
                  gathrPostData: {
                    igMediaId: igId,
                    igUserId: igUserId,
                    title: eventTitle,
                    description: igCaption,
                    imageUrl: igMediaUrl,
                    startDate: startDate.getTime(),
                    endDate: endDate.getTime(),
                    location: location,
                    tags: selectedTags,
                    permalink: igPermalink,
                    rsvpCount: 0, // fake value to silence ts, since never accessed on create page
                    iCalSequence: 0, // fake value
                  },
                }
              }
              return post;
            });
            igPostLoader.postData = newPosts;
            tempData.writePostFlag = gathrPostData === null ? "create" : "update";
            router.dismiss();
            setNavigationDismissDisabled(false);
          }}
        />
      </FixedSafeAreaView>
    </View>
  )
}

export default CreatePostFromIg;