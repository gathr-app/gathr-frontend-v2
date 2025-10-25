import { View, useWindowDimensions, Pressable } from "react-native"
import React, { useEffect, useRef, useState } from "react"
import { Image } from "expo-image"
import { appConstants } from "@/utils/constants";
import { useVideoPlayer, VideoView, PlayingChangeEventPayload } from "expo-video";
import { aspectRatioFromMediaItem, EventEmitHandler } from "@/utils/helpers";
import { FixedSafeAreaView } from "./fixedSafeAreaView";
import { ResumableZoom } from "react-native-zoom-toolkit";
import { Spinner } from "./progress";
import { useEventListener } from "expo";
import { MaterialIcons } from "@expo/vector-icons";
import { MediaUrlItem } from "@/utils/interfaces";
import { useIsFocused } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import colors from "@/colors";

export const FeedImageOrVideo: React.FC<{
  feedIdx: number,
  mediaItem: MediaUrlItem,
  isInCarouselView: boolean,
  width: number,
}> = ({ feedIdx, mediaItem, isInCarouselView, width }) => {

  const [mediaType, aspectRatio] = aspectRatioFromMediaItem(mediaItem);
  const videoPlayerRef = useRef<VideoView>(null);
  const hasLoopedBack = useRef(false);
  const startPlayWhenReady = useRef(false);

  const [allowVidNativeControls, setAllowVidNativeControls] = useState(false);
  const [isVidReplayShown, setIsVidReplayShown] = useState(false);

  const player = useVideoPlayer({ uri: mediaType === "video" ? mediaItem.url : undefined });
  const isFocused = useIsFocused();

  const sizeStyle = { width: width, height: width * aspectRatio.actual * aspectRatio.scale };

  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "readyToPlay" && startPlayWhenReady.current) {
      startPlayWhenReady.current = false;
      player.replay();
      player.play();
    }
  });

  useEffect(() => {
    if (mediaType !== "video") return;
    if (player.status === "loading") return;
    if (isInCarouselView) {
      if (Math.abs(player.currentTime - player.duration) < 0.01) {
        player.replay();
      }
      player.play();
    } else {
      player.pause();
    }
  }, [isInCarouselView]);

  useEffect(() => {
    const onVideoPlay = (payload: PlayingChangeEventPayload) => {
      if (payload.isPlaying) {
        setIsVidReplayShown(false);
      }
    };
    const onVideoEnd = () => {
      if (hasLoopedBack.current) {
        hasLoopedBack.current = false;
        setIsVidReplayShown(true);
      } else {
        hasLoopedBack.current = true;
        player.replay();
        player.play();
      }
    };
    player.addListener("playingChange", onVideoPlay);
    player.addListener("playToEnd", onVideoEnd);
    return () => {
      player.removeListener("playingChange", onVideoPlay);
      player.removeListener("playToEnd", onVideoEnd);
    };
  }, []);

  useEffect(() => {
    const unsub = EventEmitHandler.on("feedItemViewChange", (topIdx: number) => {
      if (feedIdx === topIdx && isInCarouselView) {
        if (player.status === "loading") {
          startPlayWhenReady.current = true;
        } else if (isFocused) {
          player.play();
        }
      } else {
        player.pause();
      }
    });
    return unsub;
  }, [isInCarouselView, isFocused]);

  useEffect(() => {
    if (!isFocused) {
      player.pause();
    }
  }, [isFocused]);

  return (
    <View className="bg-appBackground items-center" style={sizeStyle}>
      {mediaType === "image" ?
        <Image // TODO: SDK 54 update has caused flicker on pull to refresh with disk cache, keep an eye on this if it gets fixed
          contentFit="contain"
          style={{ width: "100%", height: "100%" }}
          source={mediaItem.url}
          transition={200}
          //cachePolicy="memory-disk"
        /> :
        <>
          <VideoView
            ref={videoPlayerRef}
            style={sizeStyle}
            fullscreenOptions={{
              enable: true,
            }}
            nativeControls={allowVidNativeControls}
            allowsVideoFrameAnalysis={false}
            player={player}
            onFullscreenEnter={() => { setAllowVidNativeControls(true); }}
            onFullscreenExit={() => { setAllowVidNativeControls(false); }}
          />
          <Pressable
            delayLongPress={200}
            onLongPress={() => { EventEmitHandler.emit("postLongPress", feedIdx, true); }}
            onPressOut={() => { EventEmitHandler.emit("postLongPress", feedIdx, false); }}
            className="absolute w-full h-full"
            onPress={() => {
            if (player.playing) {
              setAllowVidNativeControls(true); // redundantly set this or we get stuck in fullscreen for some reason in android
              videoPlayerRef.current?.enterFullscreen();
            } else {
              player.play();
            }
          }}>
          </Pressable>
          {isVidReplayShown &&
            <Pressable onPress={() => {
              player.replay();
              player.play();
            }} className="absolute w-full h-full items-center justify-center">
              <View className="bg-appBackground/50 rounded-full w-16 h-16">
                <MaterialIcons
                  className="m-auto"
                  color={colors.appPrimary}
                  name="replay"
                  size={40}
                />
              </View>
            </Pressable>
          }
        </>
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
                fullscreenOptions={{
                  enable: true,
                }}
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