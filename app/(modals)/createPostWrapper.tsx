import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Keyboard, Platform, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import PagerView from 'react-native-pager-view';
import { MaterialIcons } from "@expo/vector-icons";

import { useGlobalContext } from "@/app/_layout";
import Analytics from "@/components/createPostTabs/analytics";
import CreateUpdatePost from "@/components/createPostTabs/createUpdate";
import DeletePost from "@/components/createPostTabs/delete";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { GlobalData } from "@/utils/globalData";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const backButtonWidth = 40;

const CreatePostWrapper = () => {

  //TODO: test date picker functionality on android

  const { navigationDismissDisabled } = useGlobalContext();
  const router = useRouter();
  const pagerRef = useRef<PagerView | null>(null);
  const slideAnimationOffset = useRef(new Animated.Value(0)).current;
  const { width } = useWindowDimensions();
  const [isScrolling, setIsScrolling] = useState(false);
  const [isPreviewingMedia, setIsPreviewingMedia] = useState(false);

  const postData = GlobalData.postData!;
  const { gathrPostData } = postData;
  const headings: string[] = gathrPostData === null ? ["Create", "Stats", "Cancel"] : ["Update", "Stats", "Cancel"];
  const boxWidth = (width - backButtonWidth) / headings.length;

  useEffect(() => () => {
    GlobalData.postData = null;
  }, []);

  return (
    <FixedSafeAreaView disableBottomSafeArea disableTopSafeArea={Platform.OS === "ios"}
      className="flex-1 bg-appBackground2" pointerEvents={navigationDismissDisabled ? "none" : "auto"}
      onStartShouldSetResponder={() => {
        Keyboard.dismiss();
        return false;
      }}
    >
      <View className="flex-1 bg-appBackground">
        <View className="relative w-full flex-row bg-appBackground2 items-center mb-2">
          <TouchableOpacity
            style={{width: backButtonWidth}}
            disabled={navigationDismissDisabled}
            className="justify-center pl-1 z-10 h-10"
            onPress={() => { router.dismiss(); }}
          >
            <MaterialIcons
              color={colors.appPrimary}
              name="arrow-back-ios-new"
              size={25}
            />
          </TouchableOpacity>
          {gathrPostData === null ?
            <View className="absolute w-full items-center mx-auto">
              <Text className="text-appPrimary font-bold">New Event</Text>
            </View> :
            <>
              <View className="flex-1 flex-row relative">
                <Animated.View
                  className="bg-appForeground absolute h-1 bottom-0"
                  style={{
                    width: boxWidth,
                    left: Animated.multiply(slideAnimationOffset, boxWidth)
                  }}
                />
                {headings.map((heading, idx) =>
                  <TouchableOpacity disabled={isPreviewingMedia || navigationDismissDisabled || gathrPostData === null} key={idx} onPress={() => {
                    pagerRef.current?.setPage(idx);
                  }} className="items-center justify-center h-10 py-1 flex-1">
                    <Text className="text-appPrimary">{heading}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          }
        </View>
        <View className="flex-1">
          <PagerView ref={pagerRef} style={{width: "100%", height: "100%"}}
            initialPage={0}
            collapsable={false}
            scrollEnabled={!isPreviewingMedia && !navigationDismissDisabled && gathrPostData !== null}
            overdrag
            onPageScrollStateChanged={(e) => {
              setIsScrolling(e.nativeEvent.pageScrollState === "dragging");
            }} onPageScroll={(e) => {
              slideAnimationOffset.setValue(e.nativeEvent.position + e.nativeEvent.offset);
            }}
          >
            <CreateUpdatePost setIsPreviewingMedia={setIsPreviewingMedia} textInputsDisabled={isScrolling} />
            <Analytics gathrPostData={postData.gathrPostData!} rsvpItem={postData.rsvpItem} />
            <DeletePost textInputsDisabled={isScrolling} />
          </PagerView>
        </View>
      </View>
      <FixedSafeAreaView className="bg-appBackground" disableTopSafeArea />{/* Need this or appBackground2 seen at bottom of view (TODO: check) */}
    </FixedSafeAreaView>
  )
}

export default CreatePostWrapper;