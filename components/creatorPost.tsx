import { IgGathrPostData } from "@/utils/interfaces";
import { View, Text, Pressable, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";

import { GlobalData } from "@/utils/globalData";

export const CreatorPostPreview: React.FC<{ fromInstagram?: boolean, post: IgGathrPostData, imgSize: number, isDisabled: boolean }> = ({ fromInstagram = false, post, imgSize, isDisabled }) => {

  const router = useRouter();

  return (
    <TouchableOpacity
      onPress={() => {
        GlobalData.postData = post;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push("createPostWrapper");
      }}
      disabled={isDisabled}
      className="relative"
    >
      <Image
        className="rounded-md"
        source={{
          uri: fromInstagram ? post.igPostData!.igMediaUrls[0] : post.gathrPostData!.mediaUrls[0],
        }}
        style={{marginVertical: 5, width: imgSize, height: imgSize}}
      />
      {fromInstagram &&
        <View className={`flex-row absolute top-2 left-1 rounded-full ${post.gathrPostData === null ? "bg-appDanger opacity-60" : "bg-appBackground2 opacity-70"} p-1`}>
          <Text className={`text-appPrimary text-xs`}>{post.gathrPostData === null ? "Not Posted" : "Posted"}</Text>
        </View>
      }
      {!fromInstagram && post.gathrPostData?.mediaId.slice(0, 9) === "instagram" &&
        <View className="flex-row absolute top-2 right-1 rounded-full p-1 bg-appBackground2 opacity-70">
          <Image style={{ width: 15, height: 15 }} source={require("@/assets/instagram.png")} />
        </View>
      }
    </TouchableOpacity>
  )
}

export default CreatorPostPreview;