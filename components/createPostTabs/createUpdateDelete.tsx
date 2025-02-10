import { View, Text, TextInput, ScrollView, Alert } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { FixedSafeAreaView } from "../fixedSafeAreaView";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import PossiblyDisabledButton from "../buttons/PossiblyDisabledButton";
import { IgPostLoader } from "@/utils/api/instagram";
import { TagsPill } from "../interestsPill";
import { tags } from "@/utils/constants";
import { useRouter } from "expo-router";
import { AttendanceItem, IgGathrPostData } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { AttendanceCache, InstagramMemberListCache } from "@/utils/cache";
import { createOrUpdatePost, deletePost } from "@/utils/api/feed";
import { sendInviteEmail } from "@/utils/api/azure";
import * as Haptics from "expo-haptics";


const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const CreateUpdateDeletePost: React.FC<{ isCreateUpdateMode: boolean, textInputsDisabled: boolean }> = ({ isCreateUpdateMode: isUpdateMode, textInputsDisabled }) => {

  const now = useRef(new Date()).current;
  const { navigationDismissDisabled, setNavigationDismissDisabled, user } = useGlobalContext();
  const igUserId = user.igUserId!;
  const postData = GlobalData.postData!;
  const { igPostData, gathrPostData } = postData;
  const { igId, igCaption, igMediaUrls, igPermalink } = igPostData;

  const router = useRouter();

  const [eventTitle, setEventTitle] = useState(gathrPostData?.title ?? "");
  const [location, setLocation] = useState(gathrPostData?.location ?? "");
  const [updateMessage, setUpdateMessage] = useState("");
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

  const setDate = (setDateState: React.Dispatch<React.SetStateAction<Date>>, event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setDateState(date);
    }
  };

  return (
    <>
      {isUpdateMode &&
        <>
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
                className="bg-appBackground2 rounded text-appPrimary justify-center p-2"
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
                editable={!textInputsDisabled}
              />
            </View>
          </View>
        </>
      }
      {gathrPostData !== null &&
        <View className={`px-4 mb-3 ${isUpdateMode ? "" : "flex-1 mt-4"}`}>
          <Text className="text-appPrimary text-lg mb-1">{isUpdateMode ? "Update Message:" : "Cancelation Reason:"}</Text>
          <TextInput
            multiline
            className="bg-appBackground2 rounded text-appPrimary justify-center p-2 h-24"
            placeholder={isUpdateMode ?
              "Event postponed to tomorrow..." :
              "Event canceled due to time constraints..."
            }
            value={updateMessage}
            onChangeText={setUpdateMessage}
            maxLength={1000}
            placeholderTextColor={colors.appSecondary}
            editable={!textInputsDisabled}
          />
        </View>
      }
      {isUpdateMode &&
        <View className="px-4 flex-1">
          <Text className="text-appPrimary text-lg">Interests:</Text>
          <ScrollView>
            <View className="flex-row flex-wrap">
              {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag} setSelection={setTagSelectionState} />)}
            </View>
          </ScrollView>
        </View>
      }
      <View className="w-full">
        <PossiblyDisabledButton
          isDanger={!isUpdateMode}
          disabled={isPostButtonDisabled || navigationDismissDisabled}
          text={gathrPostData === null ? "Post" : isUpdateMode ? "Update" : "Cancel Event"}
          action={async () => {
            if (isUpdateMode) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              setNavigationDismissDisabled(true);
              const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]);
              const newRsvpCount = postData.gathrPostData?.rsvpCount ?? 0;
              const newIcalSequence = (postData.gathrPostData?.iCalSequence ?? 0) + 1;
              const iCalUid = await createOrUpdatePost(gathrPostData === null ? "create" : "update", igId, eventTitle, igCaption, igMediaUrls, startDate.getTime(), endDate.getTime(), location, selectedTags, igPermalink);
              if (iCalUid === null) return;
              await sendInviteEmail(gathrPostData === null ? "create" : "update", user.azureAccessToken, user.igUsername!, user.igUserId!, eventTitle, igCaption, startDate, endDate, location, igMediaUrls[0], iCalUid, newIcalSequence, updateMessage);
              console.log(1)
              let newattendanceItem: AttendanceItem | null = postData.attendanceItem;
              if (gathrPostData === null) {
                console.log(2)
                newattendanceItem = await AttendanceCache.fetchAttendanceItem(iCalUid, true);
                console.log(newattendanceItem)
              }
              const newPosts: IgGathrPostData[] = IgPostLoader.postData.map((post) => {
                if (post.igPostData.igId === igId) {
                  return {
                    igPostData: post.igPostData,
                    gathrPostData: {
                      igMediaId: igId,
                      igUserId: igUserId,
                      title: eventTitle,
                      description: igCaption,
                      imageUrls: igMediaUrls,
                      startDate: startDate.getTime(),
                      endDate: endDate.getTime(),
                      location: location,
                      tags: selectedTags,
                      permalink: igPermalink,
                      rsvpCount: newRsvpCount,
                      iCalSequence: newIcalSequence,
                      iCalUid: iCalUid,
                    },
                    attendanceItem: newattendanceItem,
                  }
                }
                return post;
              });
              IgPostLoader.postData = newPosts;
              GlobalData.writePostFlag = gathrPostData === null ? "create" : "update";
              router.dismiss();
              setNavigationDismissDisabled(false);
            } else {
              Alert.alert(
                `Cancel ${gathrPostData?.title}?`,
                "Your post will no longer appear on Gathr, and all members will be notified of the cancellation.",
                [
                  { text: "Do Not Cancel", onPress: () => { }, style: "cancel" },
                  { text: "Cancel", onPress: () => {
                    const runAsync = async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      setNavigationDismissDisabled(true);
                      const newIcalSequence = (postData.gathrPostData?.iCalSequence ?? 0) + 1;
                      const attendanceItem = await AttendanceCache.fetchAttendanceItem(postData.gathrPostData!.iCalUid, true);
                      const memberList = [...attendanceItem.accepted, ...attendanceItem.declined, ...attendanceItem.tentative, ...attendanceItem.notResponded];
                      const isSuccess = await deletePost(igId);
                      if (!isSuccess) return;
                      await sendInviteEmail("delete", user.azureAccessToken, user.igUsername!, user.igUserId!, eventTitle, igCaption, startDate, endDate, location, igMediaUrls[0], postData.gathrPostData!.iCalUid, newIcalSequence, updateMessage, memberList);
                      const newPosts: IgGathrPostData[] = IgPostLoader.postData.map((post) => {
                        if (post.igPostData.igId === igId) {
                          return {
                            igPostData: post.igPostData,
                            gathrPostData: null,
                            attendanceItem: null,
                          }
                        }
                        return post;
                      });
                      IgPostLoader.postData = newPosts;
                      GlobalData.writePostFlag = "delete";
                      router.dismiss();
                      setNavigationDismissDisabled(false);
                    };
                    runAsync();
                  }, style: "destructive" }
                ]
              );
            }
          }}
        />
      </View>
    </>
  )
}

export default CreateUpdateDeletePost;