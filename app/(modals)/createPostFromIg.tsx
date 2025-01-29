import { Text, TextInput, View, ScrollView, TouchableOpacity, Alert, LayoutAnimation, Animated, useWindowDimensions } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import ContextMenu from "react-native-context-menu-view";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { Keyboard } from "react-native";
import PagerView from 'react-native-pager-view';

import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { TagsPill } from "@/components/interestsPill";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags } from "@/utils/constants";
import { IgGathrPostData } from "@/utils/interfaces";
import { createOrUpdatePost, deletePost } from "@/utils/api/feed";
import { IgPostLoader } from "@/utils/api/instagram";
import { sendInviteEmail } from "@/utils/api/azure";
import { InstagramMemberListCache, InstagramProfileCache } from "@/utils/cache";
import CreateUpdateDeletePost from "@/components/createPostTabs/createUpdateDelete";
import Analytics from "@/components/createPostTabs/analytics";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const backButtonWidth = 40;

const CreatePostFromIg = () => {

  //TODO: test date picker functionality on android

  const { navigationDismissDisabled } = useGlobalContext();
  const postData = GlobalData.postData!;
  const { gathrPostData, attendanceItem } = postData;

  const headings: string[] = gathrPostData === null ? ["Create", "Stats", "Cancel"] : ["Update", "Stats", "Cancel"];

  const router = useRouter();
  const pagerRef = useRef<PagerView | null>(null);
  const slideAnimationOffset = useRef(new Animated.Value(0)).current;
  const { width } = useWindowDimensions();
  const boxWidth = (width - backButtonWidth) / headings.length;

  const [isScrolling, setIsScrolling] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => () => {
    GlobalData.postData = null;
  }, []);

  return (
    <FixedSafeAreaView disableTopSafeArea
      className="flex-1 bg-appBackground" pointerEvents={navigationDismissDisabled ? "none" : "auto"}
      onStartShouldSetResponder={() => {
        Keyboard.dismiss();
        return false;
      }}
    >
      <View className="relative w-full flex-row bg-appBackground2 items-center mb-2">
        <TouchableOpacity
          style={{width: backButtonWidth}}
          disabled={navigationDismissDisabled}
          className="justify-center bg-appBackground2 z-10 h-10"
          onPress={() => { router.dismiss(); }}
        >
          <Icon
            color={colors.appPrimary}
            name="arrow-back-ios-new"
            size={25}
            type="material"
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
                <TouchableOpacity disabled={navigationDismissDisabled || gathrPostData === null} key={idx} onPress={() => {
                  pagerRef.current?.setPage(idx);
                }} className="items-center justify-center h-10 py-1 flex-grow">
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
          scrollEnabled={!navigationDismissDisabled && gathrPostData !== null}
          overdrag
          onPageScrollStateChanged={(e) => {
            setIsScrolling(e.nativeEvent.pageScrollState === "dragging");
          }} onPageSelected={(e) => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setCurrentPage(e.nativeEvent.position);
          }} onPageScroll={(e) => {
            slideAnimationOffset.setValue(e.nativeEvent.position + e.nativeEvent.offset);
          }}
        >
          <CreateUpdateDeletePost textInputsDisabled={isScrolling} isUpdateMode={true} />
          <Analytics attendanceItem={attendanceItem} title={gathrPostData?.title ?? ""} />
          <CreateUpdateDeletePost textInputsDisabled={isScrolling} isUpdateMode={false} />
        </PagerView>
      </View>
    </FixedSafeAreaView>
  )
}

export default CreatePostFromIg;