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

const DeletePost: React.FC<{ textInputsDisabled: boolean }> = ({ textInputsDisabled }) => {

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
      <View className="px-4 mb-3 flex-1 mt-4">
        <Text className="text-appPrimary text-lg mb-1">Cancelation Reason:</Text>
        <TextInput
          multiline
          className="bg-appBackground2 rounded text-appPrimary justify-center p-2 h-24"
          placeholder="Event canceled due to time constraints..."
          value={updateMessage}
          onChangeText={setUpdateMessage}
          maxLength={1000}
          placeholderTextColor={colors.appSecondary}
          editable={!textInputsDisabled}
        />
      </View>
      <View className="w-full">
        <PossiblyDisabledButton
          isDanger={true}
          disabled={isPostButtonDisabled || navigationDismissDisabled}
          text="Cancel Event"
          action={async () => {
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
          }}
        />
      </View>
    </>
  )
}

export default DeletePost;