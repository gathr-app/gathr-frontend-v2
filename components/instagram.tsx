import { IgGathrPostData } from "@/utils/interfaces";
import { View, Text, Image, useWindowDimensions, Pressable } from "react-native";
import { useRouter } from "expo-router";

import { Icons } from "@/utils/constants";
import { SvgProps } from "react-native-svg";
const AlertCircleIcon = Icons["alertCircle"] as React.FC<SvgProps>;
const CheckCircleIcon = Icons["checkCircle"] as React.FC<SvgProps>;

export const InstagramPost: React.FC<{ post: IgGathrPostData, imgSize: number }> = ({ post, imgSize }) => {

  const router = useRouter();

  return (
    <Pressable
      onPress={() => {
        router.push("/createPostFromIg");
      }}
    >
      <Image className="rounded-md" source={{ uri: post.igPostData.igMediaUrl }} width={imgSize} height={imgSize} style={{marginVertical: 5}} />
      <View className="flex-row absolute top-2 left-1 rounded-full bg-appBackground2 p-1 opacity-70">
        <Text className="text-appPrimary text-xs">Not Posted</Text>
      </View>
    </Pressable>
  )
}

export default InstagramPost;