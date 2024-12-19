import { View, Text, Image, LayoutAnimation, TouchableOpacity, useWindowDimensions, Pressable } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BasePostProps } from "@/utils/interfaces";
import { Icon } from "@rneui/themed";
import { getBase64FromUrl } from "@/utils/helpers";
import { useRouter } from "expo-router";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, imageUri, description, setZoomImageData, orgUsername, hideProfile }) => {

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [imageData, setImageData] = useState<string | null>(null);

  const { width } = useWindowDimensions();
  const imageRef = useRef<Image | null>(null);
  const router = useRouter();

  useEffect(() => {
    getBase64FromUrl(imageUri).then((base64) => {
      setImageData(base64);
    });
  }, []);

  const configureAnimation = useMemo(() => {
    return () => {
      LayoutAnimation.configureNext({
        duration: 200,
        update: {
          type: LayoutAnimation.Types.easeOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });
    };
  }, []);

  return (
    <View className="mb-4">
      <View className="mx-2 overflow-hidden">
        {imageData === null ?
          <View className="rounded-md bg-appBackground2" style={{ height: width - 16, width: width - 16 }} /> :
          <Pressable onPress={() => {
            if (zoomIdx !== null) return;
            imageRef.current?.measure((_, __, ___, _____, pageX, pageY) => {
              setZoomImageData({
                idx: idx,
                startX: pageX,
                startY: pageY,
                size: width - 16,
                data: imageData
              });
            });
          }}>
            <Image ref={imageRef} className="rounded-md" height={width - 16} width={width - 16} source={{ uri: imageData }} />
          </Pressable>
        }
        {!hideProfile &&
          <TouchableOpacity
            className="absolute top-0 left-0 flex-row ml-1 mt-1 items-center self-start rounded-full p-1 bg-appBackground2/20"
            onPress={() => {
              router.push({
                pathname: "home/orgPage",
                params: {
                  username: orgUsername,
                  pfpUrl: imageUri
                }
              });
            }}
          >
            <Image className="rounded-full" height={30} width={30} source={{ uri: imageUri }} />
            <Text className="text-appPrimary font-bold mx-1">{orgUsername}</Text>
          </TouchableOpacity>
        }
        <TouchableOpacity className="absolute bottom-0 left-0 p-2">
          <View className="rounded-full p-2 mr-3 mt-3 flex-row items-center bg-appBackground2/20">
            <Icon
              color={colors.appPrimary}
              name="calendar-month"
              size={25}
              type="material"
            />
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          className="absolute flex-row right-0 bottom-0 p-2"
          onPress={() => {
            configureAnimation();
            setIsDescriptionShown(!isDescriptionShown);
          }}>
          <View className="p-2 ml-3 mt-3 rounded-full bg-appBackground2/20">
            <Icon
              color={colors.appPrimary}
              name={isDescriptionShown ? "close" : "more-horiz"}
              size={25}
              type="material"
            />
          </View>
        </TouchableOpacity>
      </View>
      {isDescriptionShown &&
        <View className="bg-appBackground2 rounded-md mx-2 relative pt-2 -mt-2 z-[-1]">
          <Text className="text-appPrimary m-2">
            {description}
          </Text>
        </View>
      }
    </View>
  )
}

export default BasePost;

