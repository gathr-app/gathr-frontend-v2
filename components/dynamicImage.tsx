import { View, Text, useWindowDimensions } from "react-native"
import React, { useState } from "react"
import { Image } from "expo-image"
import { FEED_IMAGE_MAX_ASPECT_RATIO } from "@/utils/constants";

const DynamicImage: React.FC<{ imageUri: string, width: number, initialAspectRatio?: number }> = ({ imageUri, width, initialAspectRatio=1 }) => {
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const dim = useWindowDimensions();
  return (
    <Image
      contentFit="contain"
      className="rounded-md"
      style={{ width: width, height: width * aspectRatio }}
      source={{ uri: imageUri }}
      onLoad={(e) => {
        const { width, height } = e.source;
        setAspectRatio(Math.min(height / width, FEED_IMAGE_MAX_ASPECT_RATIO));
      }}
    />
  )
}

export default DynamicImage;