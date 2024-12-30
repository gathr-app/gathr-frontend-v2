import { View, Text, FlatList, RefreshControl, Animated, useWindowDimensions, Pressable, TouchableOpacity, LayoutAnimation, Alert, Linking } from "react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Easing } from "react-native-reanimated";
import { Zoomable } from "@likashefqet/react-native-image-zoom";
import ContextMenu from "react-native-context-menu-view";
import { Link, useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import { Image } from "expo-image";
import { ViewToken } from "react-native";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import BasePost from "@/components/post/basePost";
import { BasePostExternalProps, FeedFilterChoice, OrgProps, ZoomImageProps } from "@/utils/interfaces";
import { GathrPostLoader } from "@/utils/api/feed";
import { Spinner } from "@/components/progress";
import { useGlobalContext } from "@/app/_layout";
import { getUniversityDomain } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const filterOptions: FeedFilterChoice[] = ["Your Interests", "Your Orgs", "All"];

const Home: React.FC<OrgProps> = ({ filterType = "All", filterKey = "", username, pfpUrl, description }) => {
  const [zoomImageData, setZoomImageData] = useState<ZoomImageProps | null>(null);
  const [isCurrentlyZoomedIn, setIsCurrentlyZoomedIn] = useState(false);
  const [filterChoice, setFilterChoice] = useState<FeedFilterChoice>(filterType);
  const [isJoined, setIsJoined] = useState(false); // has subscribed to org
  const [showScreenBlock, setShowScreenBlock] = useState(false); // context menu dismisses and activates pressable in one click. Workaround is to block the screen when menu is active.
  const [isPostsLoading, setIsPostsLoading] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [postPropsList, setPostPropsList] = useState<BasePostExternalProps[]>([]);

  const { height } = useWindowDimensions();
  const { user } = useGlobalContext();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const positionAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const sizeAnim = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const postLoader = useRef(new GathrPostLoader({ filterType, filterKey }, getUniversityDomain(user.email))).current;

  const loadPosts = async () => {
    if (postLoader.isLoading || postLoader.noMoreLeft) return;
    setIsPostsLoading(true);
    await postLoader.getPosts();
    setPostPropsList(postLoader.postPropsList);
    setIsPostsLoading(false);
  };

  const reloadFeed = async () => {
    setIsPullRefreshing(true);
    postLoader.reset();
    await loadPosts();
    setIsPullRefreshing(false);
  };

  const loadPostsIfLastPostInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<BasePostExternalProps>[] }) => {
    if (viewableItems.length === 0 || postLoader.postPropsList.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === postLoader.postPropsList.length - 1) loadPosts();
  }, []);

  useEffect(() => { loadPosts(); }, []);

  useEffect(() => {
    if (zoomImageData === null) return;

    positionAnim.setValue({ x: zoomImageData.startX, y: zoomImageData.startY });
    sizeAnim.setValue(zoomImageData.size);
    fadeAnim.setValue(0);

    Animated.parallel([
      Animated.timing(positionAnim, {
        toValue: { x: 0, y: (height - zoomImageData.size - 16) / 2 },
        duration: 150,
        useNativeDriver: false,
      }),
      Animated.timing(sizeAnim, {
        toValue: zoomImageData.size + 16,
        duration: 150,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start(() => {
      setIsCurrentlyZoomedIn(true);
    });
  }, [zoomImageData]);

  const handlePressClose = () => {
    if (!zoomImageData) return;

    setIsCurrentlyZoomedIn(false);
    Animated.parallel([
      Animated.timing(positionAnim, {
        toValue: { x: zoomImageData.startX, y: zoomImageData.startY },
        duration: 150,
        useNativeDriver: false,
      }),
      Animated.timing(sizeAnim, {
        toValue: zoomImageData.size,
        duration: 150,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start(() => {
      setZoomImageData(null);
    });
  };

  return (
    <>
      <FixedSafeAreaView className="z-10 bg-appBackground2" disableBottomSafeArea>
        {filterChoice === "_org" ?
          <View>
            <View className="flex-row items-center justify-center pr-3 w-screen pb-3">
              <TouchableOpacity
                className="flex-row items-center pl-3 h-full"
                onPress={() => { router.dismiss(); }}
              >
                <Icon
                  color={colors.appPrimary}
                  name="arrow-back-ios-new"
                  size={25}
                  style={{ transform: [{ scaleY: 1.5 }] }}
                  type="material"
                />
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-row items-center flex-1"
                onPress={() => { Linking.openURL(`https://instagram.com/${username}`); }}
              >
                {pfpUrl &&
                  <Image className="rounded-full mr-3" source={{ uri: pfpUrl }} style={{ width: 60, height: 60 }} />
                }
                <View className="gap-1">
                  <Text className="text-appPrimary font-semibold">{username}</Text>
                  <Text className="text-appSecondary font-light">{"100 members"}</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-row items-center justify-center pl-4 pr-2 h-full"
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  if (isJoined) {
                    Alert.alert(
                      `Leave ${username}?`,
                      "You will no longer receive notifications from this organization.",
                      [
                        { text: "Cancel", onPress: () => { }, style: "cancel" },
                        { text: "Leave", onPress: () => { setIsJoined(!isJoined); }, style: "destructive" }
                      ]
                    );
                  } else {
                    setIsJoined(!isJoined);
                  }
                }}
              >
                <Icon
                  color={isJoined ? colors.appForeground : colors.appPrimary}
                  name={isJoined ? "check-circle" : "add-circle"}
                  size={25}
                  type="material"
                />
                <Text className={`${isJoined ? "text-appForeground" : "text-appPrimary"} font-medium text-lg ml-1`}>{isJoined ? "Joined" : "Join"}</Text>
              </TouchableOpacity>
            </View>
            <Text className="text-appPrimary font-light mx-4 mb-3">{description}</Text>
          </View> : filterChoice === "_interest" ?
            <View className="flex-row items-center justify-center h-10 w-screen">
              <TouchableOpacity
                className="flex-row items-center pl-3 h-full"
                onPress={() => { router.dismiss(); }}
              >
                <Icon
                  color={colors.appPrimary}
                  name="arrow-back-ios-new"
                  size={20}
                  style={{ transform: [{ scaleY: 1.2 }] }}
                  type="material"
                />
              </TouchableOpacity>
              <Text className="text-appPrimary font-bold text-2xl ml-1 mr-auto">{filterKey}</Text>
            </View> :
            <View className="flex-row items-center justify-center px-4 h-10 w-screen">
              <Text className="text-appPrimary font-bold text-2xl mr-auto">Gathr</Text>
              <ContextMenu
                dropdownMenuMode
                disabled={isCurrentlyZoomedIn}
                actions={filterOptions.map((option) => ({ title: option, selected: option === filterChoice }))}
                onPress={((e) => {
                  setShowScreenBlock(false);
                  setFilterChoice(filterOptions[e.nativeEvent.index]);
                })}
                onCancel={() => { setShowScreenBlock(false); }}
              >
                <Pressable onPress={() => { setShowScreenBlock(true); }} className="h-full flex-row items-center justify-center">
                  <Text className="text-appSecondary text-sm mr-2">{filterChoice}</Text>
                  <Icon
                    color={colors.appSecondary}
                    name="caret-down" size={25}
                    type="font-awesome"
                  />
                </Pressable>
              </ContextMenu>
            </View>
        }
      </FixedSafeAreaView>
      <FlatList
        className="bg-appBackground pt-6"
        showsVerticalScrollIndicator={false}
        data={postPropsList}
        keyExtractor={(item, index) => index.toString()} // Ensure unique keys for items
        renderItem={({ item, index }) => (
          <BasePost
            key={index}
            {...item}
            idx={index}
            zoomIdx={zoomImageData?.idx ?? null}
            setZoomImageData={setZoomImageData}
          />
        )}
        ListEmptyComponent={
          isPostsLoading && !isPullRefreshing ? (
            <View className="mt-6">
              <Spinner />
            </View>
          ) : null
        }
        refreshControl={
          <RefreshControl
            enabled={!isPostsLoading}
            refreshing={isPullRefreshing}
            onRefresh={reloadFeed}
          />
        }
        onViewableItemsChanged={loadPostsIfLastPostInView}
      />

      {zoomImageData && (
        <>
          <Animated.View
            className="absolute z-20 bg-appBackground w-screen h-screen"
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.9)",
              opacity: fadeAnim
            }}
          >
            <Pressable className="w-full h-full" onPress={handlePressClose} />
          </Animated.View>
          <Pressable className="absolute z-20" onPress={handlePressClose}>
            <Zoomable>
              <Animated.Image
                style={{
                  position: "absolute",
                  opacity: fadeAnim,
                  left: positionAnim.x,
                  top: positionAnim.y,
                  width: sizeAnim,
                  height: sizeAnim,
                }}
                source={{ uri: zoomImageData.data }}
              />
            </Zoomable>
          </Pressable>
        </>
      )}
      {showScreenBlock && <View className="absolute bg-transparent w-screen h-screen" />}
    </>
  );
};

export default Home;
