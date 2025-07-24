import { IgGathrPostData } from "@/utils/interfaces";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";

import PossiblyDisabledButton from "../buttons/PossiblyDisabledButton";
import { useGlobalContext } from "@/app/_layout";
import { deletePost } from "@/utils/api/feed";
import { IgPostLoader } from "@/utils/api/instagram";
import { GlobalData } from "@/utils/globalData";
import { propagatePostUpdate } from "@/utils/api/org";


const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const DeletePost: React.FC<{ textInputsDisabled: boolean }> = ({ textInputsDisabled }) => {

  const router = useRouter();
  const [updateMessage, setUpdateMessage] = useState("");
  const { navigationDismissDisabled, setNavigationDismissDisabled } = useGlobalContext();

  const postData = GlobalData.postData!;
  const { igPostData, gathrPostData } = postData;
  let mediaId: string;
  if (igPostData === null) {
    if (gathrPostData === null) {
      return <></>;
    } else {
      mediaId = gathrPostData.mediaId;
    }
  } else {
    mediaId = `instagram_${igPostData.igMediaId}`;
  }

  return (
    <>
      <View className="px-4 mb-3 mt-4">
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
      <Text className="text-appSecondary/70 italic text-sm mx-4 mb-auto">All users who RSVP'd or follow your organization will be notified.</Text>
      <View className="w-full">
        <PossiblyDisabledButton
          isDanger={true}
          disabled={navigationDismissDisabled}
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
                    const isSuccess = await deletePost(mediaId, updateMessage);
                    if (!isSuccess) return;
                    propagatePostUpdate("delete", "mediaId", mediaId, { gathrPostData: null, rsvpItem: null })
                    GlobalData.writePostFlag = "delete";
                    setNavigationDismissDisabled(false);
                    router.dismiss();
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