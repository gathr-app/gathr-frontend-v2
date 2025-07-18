import { View, Text, useWindowDimensions } from "react-native"
import React, { useState } from "react"
import { Image, ImageSource } from "expo-image"
import { appConstants } from "@/utils/constants";

const DynamicImage: React.FC<{ imgSource: ImageSource | string, width?: number }> = ({ imgSource, width }) => {
  const [aspectRatio, setAspectRatio] = useState({
    actual: 1,
    scale: 1,
  });
  const dim = useWindowDimensions();
  const width_ = width ?? dim.width;
  return (
    <View className="rounded-md bg-appBackground items-center" style={{ width: width_, height: width_ * aspectRatio.actual * aspectRatio.scale }}>
      <Image
        contentFit="contain"
        className="rounded-md"
        style={{ width: "100%", height: "100%" }}
        source={imgSource}
        onLoad={(e) => {
          const { width, height } = e.source;
          const actualRatio = height / width;
          let scale = 1;
          if (actualRatio > appConstants.FEED_IMAGE_MAX_ASPECT_RATIO) {
            scale = appConstants.FEED_IMAGE_MAX_ASPECT_RATIO / actualRatio;
          }
          setAspectRatio({
            actual: actualRatio,
            scale: scale,
          });
        }}
      />
    </View>
  )
}

export default DynamicImage;