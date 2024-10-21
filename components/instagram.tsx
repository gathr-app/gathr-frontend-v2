import { IgGathrPostData } from "@/utils/interfaces";
import { View, Text, Image, useWindowDimensions, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as FileSystem from "expo-file-system";

import { Icons } from "@/utils/constants";
import { SvgProps } from "react-native-svg";
import { useEffect, useState } from "react";
import { getBase64FromUrl } from "@/utils/helpers";
import { useGlobalContext } from "@/app/_layout";
const AlertCircleIcon = Icons["alertCircle"] as React.FC<SvgProps>;
const CheckCircleIcon = Icons["checkCircle"] as React.FC<SvgProps>;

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
        tempData.igId = post.igPostData.igId;
        router.push("createPostFromIg");
      }}
      style={({ pressed }) => ({opacity: pressed ? 0.7 : 1})}
    >
      {imgData === null ?
      <View className="bg-appBackground2 opacity-50 rounded-md" style={{width: imgSize, height: imgSize, marginVertical: 5}}/> :
      <Image
        width={imgSize}
        height={imgSize}
        className="rounded-md"
        source={{
          uri: imgData,
        }}
        style={{marginVertical: 5}}
      />

      }
      <View className="flex-row absolute top-2 left-1 rounded-full bg-appBackground2 p-1 opacity-70">
      <Text className="text-appPrimary text-xs">Not Posted</Text>
      </View>
    </Pressable>
  )
}

export default InstagramPost;