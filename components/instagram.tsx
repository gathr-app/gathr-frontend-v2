import { IgGathrPostData } from "@/utils/interfaces";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";

import { useEffect, useState } from "react";
import { getBase64FromUrl } from "@/utils/helpers";
import { useGlobalContext } from "@/app/_layout";

export const InstagramPost: React.FC<{ post: IgGathrPostData, imgSize: number }> = ({ post, imgSize }) => {

  const router = useRouter();
  const [imgData, setImgData] = useState<string | null>(null);
  const { tempData } = useGlobalContext();

  useEffect(() => {
    getBase64FromUrl(post.igPostData.igMediaUrl).then((base64) => {
      setImgData(base64);
    })
  }, []);

  return (
    <Pressable
      onPress={() => {
        if (imgData === null) { return; }
        tempData.igSelectedImageData = imgData;
        tempData.postData = post;
        router.push("createPostFromIg");
      }}
      style={({ pressed }) => ({opacity: pressed ? 0.7 : 1})}
    >
      {imgData === null ?
      <View className="bg-appBackground2 opacity-50 rounded-md" style={{width: imgSize, height: imgSize, marginVertical: 5}}/> :
      <Image
        className="rounded-md"
        source={{
          uri: imgData,
        }}
        style={{marginVertical: 5, width: imgSize, height: imgSize}}
      />

      }
      <View className={`flex-row absolute top-2 left-1 rounded-full ${post.gathrPostData === null ? "bg-appDanger opacity-60" : "bg-appBackground2 opacity-70"} p-1`}>
      <Text className={`text-appPrimary text-xs`}>{post.gathrPostData === null ? "Not Posted" : "Posted"}</Text>
      </View>
    </Pressable>
  )
}

export default InstagramPost;