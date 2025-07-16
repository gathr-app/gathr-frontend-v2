import { IgGathrPostData } from "@/utils/interfaces";
import { View, Text, Pressable, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";

import { GlobalData } from "@/utils/globalData";

export const InstagramPost: React.FC<{ post: IgGathrPostData, imgSize: number, isDisabled: boolean }> = ({ post, imgSize, isDisabled }) => {

  const router = useRouter();

  return (
    <TouchableOpacity
      onPress={() => {
        GlobalData.postData = post;
        router.push("createPostFromIg");
      }}
      disabled={isDisabled}
    >
      <Image
        className="rounded-md"
        source={{
          uri: post.igPostData!.igMediaUrls[0],
        }}
        style={{marginVertical: 5, width: imgSize, height: imgSize}}
      />
      <View className={`flex-row absolute top-2 left-1 rounded-full ${post.gathrPostData === null ? "bg-appDanger opacity-60" : "bg-appBackground2 opacity-70"} p-1`}>
      <Text className={`text-appPrimary text-xs`}>{post.gathrPostData === null ? "Not Posted" : "Posted"}</Text>
      </View>
    </TouchableOpacity>
  )
}

export default InstagramPost;