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
import { getFirestore } from "@react-native-firebase/firestore";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const now = new Date();

const CreatePostFromIg = () => {

  //TODO: test date picker functionality on android

  const { tempData, navigationDismissDisabled, setNavigationDismissDisabled, user } = useGlobalContext();
  const { igUserId } = user;
  if (igUserId === null) { throw new Error("IG user ID null"); }
  const { igSelectedImageData, postData, igPostLoader } = tempData as {
    igSelectedImageData: string | undefined,
    postData: IgGathrPostData,
    igPostLoader: IgPostLoader,
  };
  const { igPostData, gathrPostData } = postData
  const { igId, igCaption, igMediaUrl } = igPostData;
  if (!igSelectedImageData || !igId) { throw new Error("Undefined IG data"); }

  const router = useRouter();

  const [eventTitle, setEventTitle] = useState(gathrPostData?.title ?? "");
  const [startDate, setStartDate] = useState(gathrPostData?.startDate ? new Date(gathrPostData.startDate) : new Date());
  const [endDate, setEndDate] = useState(gathrPostData?.endDate ? new Date(gathrPostData.endDate) : new Date());
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>((() => {
    if (gathrPostData?.tags) {
      const selectedTagSet = new Set(gathrPostData.tags);
      return tags.map((tag) => selectedTagSet.has(tag));
    }
    return Array(tags.length).fill(false);
  })());

  const isPostButtonDisabled = useMemo(() => eventTitle.trim().length === 0, [eventTitle]);
  const minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000);
  console.log(startDate)
  console.log(endDate)


  // useEffect(() => {
  //   if (startDate < now) {
  //     setStartDate(now);
  //   }
  // }, [startDate]);
  // useEffect(() => {
  //   console.log(endDate)
  //   if (endDate < minEndDate) {
  //     setEndDate(minEndDate);
  //   }
  // }, [endDate, minEndDate]);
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
  // useEffect(() => () => {
  //   console.log("unmount")
  //   delete tempData.igSelectedImageData;
  //   delete tempData.postData;
  // }, []); // unmount may cause hot reload error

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
                      tempData.writePostFlag = true;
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
      <View className=" flex-row items-center justify-between px-4 mb-2">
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
      <View className=" flex-row items-center justify-between px-4 mb-4">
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
          isDisabled={isPostButtonDisabled || navigationDismissDisabled}
          text={gathrPostData === null ? "Post" : "Update"}
          action={async () => {
            setNavigationDismissDisabled(true);
            const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]);
            await createOrUpdatePost(gathrPostData === null ? "create" : "update", igId, eventTitle, igCaption, igMediaUrl, startDate.getTime(), endDate.getTime(), selectedTags);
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
                    tags: selectedTags,
                    rsvpCount: 0, // TODO
                  },
                }
              }
              return post;
            });
            igPostLoader.postData = newPosts;
            tempData.writePostFlag = true;
            router.dismiss();
            setNavigationDismissDisabled(false);
          }}
        />
      </FixedSafeAreaView>
    </View>
  )
}

export default CreatePostFromIg;