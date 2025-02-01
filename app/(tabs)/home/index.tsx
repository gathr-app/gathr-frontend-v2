import { View, Text, RefreshControl, Animated, useWindowDimensions, Pressable, TouchableOpacity, LayoutAnimation, Alert } from "react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Easing } from "react-native-reanimated";
import { Zoomable } from "@likashefqet/react-native-image-zoom";
import ContextMenu from "react-native-context-menu-view";
import { useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import { Image } from "expo-image";
import { ViewToken } from "react-native";
import { FlatList } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import BasePost from "@/components/post/basePost";
import { BasePostExternalProps, FeedFilterChoice, OrgProps, ZoomImageProps } from "@/utils/interfaces";
import { GathrPostLoader } from "@/utils/api/feed";
import { Spinner } from "@/components/progress";
import { useGlobalContext } from "@/app/_layout";
import { getUniversityDomain } from "@/utils/helpers";
import { FEED_IMAGE_MAX_ASPECT_RATIO } from "@/utils/constants";
import { InstagramProfileCache } from "@/utils/cache";
import { joinLeaveOrg } from "@/utils/api/user";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const filterOptions: FeedFilterChoice[] = ["Your Interests", "Your Orgs", "All"];
const animationDuration = 300;

const Home: React.FC<OrgProps> = ({ filterType = "All", filterKey = "", isHomePage = true, ...orgProps }) => {
  const [zoomImageData, setZoomImageData] = useState<ZoomImageProps | null>(null);
  const [filterTypeState, setFilterTypeState] = useState<FeedFilterChoice>(filterType);
  const [filterKeyState, setFilterKeyState] = useState<string>(filterKey);
  const [isJoined, setIsJoined] = useState(InstagramProfileCache.cache.hasOwnProperty(filterKeyState)); // has subscribed to org
  const [isOrgJoinLeaveDisabled, setIsOrgJoinLeaveDisabled] = useState(false);
  const [showScreenBlock, setShowScreenBlock] = useState(false); // context menu dismisses and activates pressable in one click. Workaround is to block the screen when menu is active.
  const [isPostsLoading, setIsPostsLoading] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [postPropsList, setPostPropsList] = useState<BasePostExternalProps[]>([]);
  const [isOrgDescriptionHidden, setIsOrgDescriptionHidden] = useState(false);
  const [orgDescriptionHeight, setOrgDescriptionHeight] = useState(0);

  const { height } = useWindowDimensions();
  const { user } = useGlobalContext();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const positionAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const widthAnim = useRef(new Animated.Value(0)).current;
  const heightAnim = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const postLoader = useRef(new GathrPostLoader({ filterType: filterTypeState, filterKey: filterKeyState }, getUniversityDomain(user.email), user.following, user.tags)).current;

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
    postLoader.orgs = user.following;
    postLoader.tags = user.tags;
    await loadPosts();
    setIsPullRefreshing(false);
  };

  const joinLeaveOrgHelper = (isJoining: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsJoined(isJoining);
    InstagramProfileCache.cache[filterKeyState].isMember = isJoining;
    setIsOrgJoinLeaveDisabled(true);
    joinLeaveOrg(isJoining, filterKeyState).then((isSuccess) => {
      setIsOrgJoinLeaveDisabled(false);
      if (!isSuccess) {
        setIsJoined(!isJoining);
        InstagramProfileCache.cache[filterKeyState].isMember = !isJoining;
      }
    });
  };

  const loadPostsIfLastPostInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<BasePostExternalProps>[] }) => {
    if (viewableItems.length === 0 || postLoader.postPropsList.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === postLoader.postPropsList.length - 1) loadPosts();
  }, []);

  useEffect(() => {
    InstagramProfileCache.setEmail(user.email);
    loadPosts();
    filterTypeState === "_org" && InstagramProfileCache.getProfileById(filterKeyState).then((profile) => {
      if (!profile) return;
      setIsJoined(profile.isMember);
    });
  }, []);

  useEffect(() => {
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;

    const aspectRatio = Math.min(zoomImageData.imageSource.height / zoomImageData.imageSource.width, FEED_IMAGE_MAX_ASPECT_RATIO);
    positionAnim.setValue({ x: zoomImageData.startX, y: zoomImageData.startY });
    widthAnim.setValue(zoomImageData.size);
    heightAnim.setValue(zoomImageData.size * aspectRatio)
    fadeAnim.setValue(0);

    Animated.parallel([
      Animated.timing(positionAnim, {
        toValue: { x: 0, y: height / 2 - (zoomImageData.size + 16) * aspectRatio / 2 },
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(widthAnim, {
        toValue: zoomImageData.size + 16,
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(heightAnim, {
        toValue: (zoomImageData.size + 16) * aspectRatio,
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
    ]).start();
  }, [zoomImageData]);

  const handleZoomDismiss = () => {
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;

    const aspectRatio = Math.min(zoomImageData.imageSource.height / zoomImageData.imageSource.width, FEED_IMAGE_MAX_ASPECT_RATIO);

    Animated.parallel([
      Animated.timing(positionAnim, {
        toValue: { x: zoomImageData.startX, y: zoomImageData.startY },
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(widthAnim, {
        toValue: zoomImageData.size,
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(heightAnim, {
        toValue: zoomImageData.size * aspectRatio,
        duration: animationDuration,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: animationDuration,
        useNativeDriver: false,
      }),
    ]).start(() => {
      setZoomImageData(null);
    });
  };

  return (
    <>
      <FixedSafeAreaView className="bg-appBackground2 z-10" disableBottomSafeArea>
        {filterTypeState === "_org" && !isHomePage ?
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
              <View className="flex-row items-center flex-1">
                {orgProps.pfpUrl &&
                  <Image className="rounded-full mr-3" source={{ uri: orgProps.pfpUrl }} style={{ width: 60, height: 60 }} />
                }
                <View className="gap-1">
                  <Text className="text-appPrimary font-semibold">{orgProps.username}</Text>
                  <Text className="text-appSecondary font-light">{"100 members"}</Text>
                </View>
              </View>
              <TouchableOpacity
                disabled={isOrgJoinLeaveDisabled}
                className="flex-row items-center justify-center pl-4 pr-2 h-full"
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  if (isJoined) {
                    Alert.alert(
                      `Leave ${orgProps.username}?`,
                      "You will no longer receive notifications from this organization.",
                      [
                        { text: "Cancel", onPress: () => { }, style: "cancel" },
                        {
                          text: "Leave", onPress: () => {
                            joinLeaveOrgHelper(false);
                          }, style: "destructive"
                        }
                      ]
                    );
                  } else {
                    joinLeaveOrgHelper(true);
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
          </View> : filterTypeState === "_interest" && !isHomePage ?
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
              <Text className="text-appPrimary font-bold text-2xl ml-1 mr-auto">{filterKeyState}</Text>
            </View> :
            <View className="flex-row items-center justify-center px-4 h-12 w-screen">
              <Text className="text-appPrimary font-bold text-3xl mr-auto">Gathr</Text>
              <ContextMenu
                dropdownMenuMode
                disabled={zoomImageData !== null}
                actions={filterOptions.map((option) => ({
                  title: option,
                  selected: option === filterTypeState,
                  actions: option !== "Your Interests" ? undefined : (["All"]).concat(user.tags).map((tag) => ({
                    title: tag,
                    selected: (filterTypeState === "Your Interests" && tag === "All") || filterKeyState === tag,
                  }))
                }))}
                onPress={((e) => {
                  setShowScreenBlock(false);
                  if (e.nativeEvent.indexPath.length > 1) {
                    if (e.nativeEvent.name === "All") {
                      if (filterTypeState === "Your Interests") return;
                      setFilterTypeState("Your Interests");
                      setFilterKeyState("");
                      postLoader.reset({ filterType: "Your Interests", filterKey: "" });
                    } else {
                      if (e.nativeEvent.name === filterKeyState) return;
                      setFilterTypeState("_interest");
                      setFilterKeyState(e.nativeEvent.name);
                      postLoader.reset({ filterType: "_interest", filterKey: e.nativeEvent.name });
                    }
                    loadPosts();
                  } else {
                    if (e.nativeEvent.name === filterTypeState) return;
                    setFilterTypeState(e.nativeEvent.name as FeedFilterChoice);
                    postLoader.reset({ filterType: e.nativeEvent.name as FeedFilterChoice, filterKey: "" });
                    loadPosts();
                  }
                })}
                onCancel={() => { setShowScreenBlock(false); }}
              >
                <Pressable onPress={() => { setShowScreenBlock(true); }} className="h-full flex-row items-center justify-center">
                  <Text className="text-appSecondary text-sm mr-2">{filterTypeState === "_interest" ? filterKeyState : filterTypeState}</Text>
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
      <View className="relative flex-1">
        <FlatList
          style={{ paddingTop: orgDescriptionHeight + 16 }}
          className="bg-appBackground"
          showsVerticalScrollIndicator={false}
          data={postPropsList}
          keyExtractor={(_, index) => index.toString()} // Ensure unique keys for items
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
              progressViewOffset={orgDescriptionHeight}
            />
          }
          onViewableItemsChanged={loadPostsIfLastPostInView}
          onScroll={(e) => {
            if (!orgDescriptionHeight || filterTypeState !== "_org") return;
            const { y } = e.nativeEvent.contentOffset;
            const shouldBeHidden = y > orgDescriptionHeight;
            if (isOrgDescriptionHidden === shouldBeHidden) return;
            LayoutAnimation.configureNext({
              duration: 200,
              update: {
                type: LayoutAnimation.Types.easeInEaseOut,
              },
            });
            setIsOrgDescriptionHidden(filterTypeState === "_org" && y > orgDescriptionHeight);
          }}
        />
        {filterTypeState === "_org" &&
          <View
            onLayout={(e) => {
              setOrgDescriptionHeight(e.nativeEvent.layout.height);
            }}
            className="absolute w-full left-0 bg-appBackground2"
            style={{ top: isOrgDescriptionHidden ? -orgDescriptionHeight : 0 }}
          >
            <Text className="text-appPrimary font-light mx-4 mb-3">{orgProps.description}</Text>
          </View>
        }
      </View>

      {zoomImageData && (
        <>
          <Animated.View
            className="absolute bg-appBackground w-screen h-screen z-10"
            style={{

              backgroundColor: "rgba(0, 0, 0, 0.9)",
              opacity: fadeAnim
            }}
          >
            <Pressable className="w-full h-full" onPress={handleZoomDismiss} />
          </Animated.View>
          <Pressable className="absolute z-10" onPress={handleZoomDismiss}>
            <Zoomable>
              <Animated.View
                style={{
                  position: "absolute",
                  opacity: fadeAnim,
                  left: positionAnim.x,
                  top: positionAnim.y,
                  width: widthAnim,
                  height: heightAnim,
                }}
              >
                <Image source={zoomImageData.imageSource} style={{ width: "100%", height: "100%" }} />
              </Animated.View>
            </Zoomable>
          </Pressable>
        </>
      )}
      {showScreenBlock && <View className="absolute bg-transparent w-screen h-screen" />}
    </>
  );
};

export default Home;