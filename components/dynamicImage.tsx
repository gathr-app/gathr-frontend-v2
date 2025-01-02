import { View, Text } from "react-native"
import React, { useState } from "react"
import { Image } from "expo-image"

const DynamicImage: React.FC<{ imageUri: string, width: number, initialAspectRatio?: number }> = ({ imageUri, width, initialAspectRatio=1 }) => {
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const maxAspectRatio = 1.5;
  return (
    <Image
      contentFit="contain"
      className="rounded-md"
      style={{ width: width, height: width * aspectRatio }}
      source={{ uri: imageUri }}
      onLoad={(e) => {
        const { width, height } = e.source;
        setAspectRatio(Math.min(height / width, maxAspectRatio));
      }}
    />
  )
}

export default DynamicImage;