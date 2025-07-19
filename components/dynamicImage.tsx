import { View, Text, useWindowDimensions, Pressable, StyleSheet } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { Image } from "expo-image"
import { appConstants } from "@/utils/constants";
import { useVideoPlayer, VideoView } from "expo-video";
import { aspectRatioFromGathrUrl, parseGathrUrl } from "@/utils/helpers";
import { FixedSafeAreaView } from "./fixedSafeAreaView";
import { ResumableZoom } from "react-native-zoom-toolkit";
import { Spinner } from "./progress";
import { useEventListener } from "expo";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export const FeedImageOrVideo: React.FC<{ mediaUrl: string, isInView: boolean, width: number }> = ({ mediaUrl, isInView, width }) => {

  const [mediaType, aspectRatio] = useMemo(() => aspectRatioFromGathrUrl(mediaUrl), []);

  const videoPlayerRef = useRef<VideoView>(null);
  const [allowVidNativeControls, setAllowVidNativeControls] = useState(false);

  const player = useVideoPlayer({ uri: mediaType === "video" ? mediaUrl : undefined });

  useEffect(() => {
    if (isInView) {
      if (player.currentTime === player.duration) {
        player.replay();
      }
      player.play();
    } else {
      player.pause()
    }
  }, [isInView])

  return (
    <View className="bg-appBackground items-center" style={{ width: width, height: width * aspectRatio.actual * aspectRatio.scale }}>
      {mediaType === "image" ?
        <Image
          contentFit="contain"
          style={{ width: "100%", height: "100%" }}
          source={mediaUrl}
        /> :
        <Pressable onPress={() => {
          player.play();
          videoPlayerRef.current?.enterFullscreen();
        }}>
          <VideoView
            ref={videoPlayerRef}
            style={{ width: width, height: width * aspectRatio.actual * aspectRatio.scale }}
            allowsFullscreen
            nativeControls={allowVidNativeControls}
            player={player}
            onFullscreenEnter={() => { setAllowVidNativeControls(true); }}
            onFullscreenExit={() => { setAllowVidNativeControls(false); }}
          />
        </Pressable>
      }
    </View>
  )
};

export const CreatorPreviewImageOrVideo: React.FC<{
  mediaUrl: string,
  imgWidth: number,
  imgHeight: number,
  isImage: boolean,
  onDismiss: () => void,
}> = ({ mediaUrl, imgWidth, imgHeight, isImage, onDismiss }) => {

  const [vidLoading, setVidLoading] = useState(true);
  const dim = useWindowDimensions();
  let scale = 1;
  const actualRatio = imgHeight / imgWidth;
  if (actualRatio > appConstants.FEED_IMAGE_MAX_ASPECT_RATIO) {
    scale = appConstants.FEED_IMAGE_MAX_ASPECT_RATIO / actualRatio;
  }
  const aspectRatio = {
    actual: actualRatio,
    scale: scale,
  };
  const videoPlayerRef = useRef<VideoView>(null);
  const player = useVideoPlayer({ uri: isImage ? undefined : mediaUrl });
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "readyToPlay") {
      player.play();
      setVidLoading(false);
    }
  });
    
  const containerDimensionStyle = { width: dim.width, height: dim.width * aspectRatio.actual * aspectRatio.scale }

  return (
    <FixedSafeAreaView disableTopSafeArea>
      <View style={containerDimensionStyle}>
        <ResumableZoom
          panMode="friction"
          onPanEnd={(e) => {
            if (e.translationY > 50 && Math.abs(e.translationX) < 50) {
              onDismiss();
            }
          }}
        >
          {isImage ?
            <Image
              style={containerDimensionStyle}
              contentFit="contain"
              className="rounded-md"
              source={mediaUrl}
            /> : <View style={containerDimensionStyle}>
              <VideoView
                style={vidLoading ? undefined : containerDimensionStyle}
                ref={videoPlayerRef}
                allowsFullscreen
                nativeControls
                player={player}
              />
              {vidLoading &&
                 <Spinner />
              }
            </View>
          }
        </ResumableZoom>
      </View>
    </FixedSafeAreaView>
  );
};