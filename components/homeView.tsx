import { View, Text, RefreshControl, Animated, useWindowDimensions, Pressable, TouchableOpacity, LayoutAnimation, Alert, Linking } from "react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Easing } from "react-native-reanimated";
import { Zoomable } from "@likashefqet/react-native-image-zoom";
import ContextMenu from "react-native-context-menu-view";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import { Image } from "expo-image";
import { ViewToken } from "react-native";
import { FlatList } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import BasePost from "@/components/post/basePost";
import { BasePostExternalProps, FeedFilterChoice, OrgProps, ZoomImageProps } from "@/utils/interfaces";
import { GathrPostLoader, goToBasePost } from "@/utils/api/feed";
import { Spinner } from "@/components/progress";
import { useGlobalContext } from "@/app/_layout";
import { backgroundToActiveOrUnknown, showTutorialMessage } from "@/utils/helpers";
import { feedConstants } from "@/utils/constants";
import { InstagramProfileCache } from "@/utils/cache";
import { joinLeaveOrg } from "@/utils/api/user";
import { useIsFocused } from "@react-navigation/native";
import { GlobalData } from "@/utils/globalData";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// TAGS = INTERESTS (we're too far into development to rename everything)
// options for the filter dropdown
// "Your Interests": All interests under the global context user tags
// "Your Orgs": All followed orgs under the global context user following
// "All": All posts (no filter)
// "_org": Filter for particular org (not available on root home view, but rather pushed onto orgPage.js which routes back here)
// "_interest": Filter for a particular interest
const filterOptions: FeedFilterChoice[] = ["Your Interests", "Your Orgs", "All"]; 
const animationDuration = 300; // animation duration for image zoom

const HomeView: React.FC<OrgProps> = ({ filterType = "All", filterKey = "", isHomePage = true, ...orgProps }) => {
  const [zoomImageData, setZoomImageData] = useState<ZoomImageProps | null>(null); // zoom images are absolutely postioned on the actual post image, so we need to store the dimensions, location, and image itself
  const [filterTypeState, setFilterTypeState] = useState<FeedFilterChoice>(filterType); // filter types as described above, but _org and _interest require a filter key
  const [filterKeyState, setFilterKeyState] = useState<string>(filterKey); // for type _org and _interest, the string that represents the respective org or interest we filter by
  const [isJoined, setIsJoined] = useState(InstagramProfileCache.cache.hasOwnProperty(filterKeyState)); // has subscribed to org
  const [isOrgJoinLeaveDisabled, setIsOrgJoinLeaveDisabled] = useState(false); // clicking on join/leave, we need to wait for api call response before we enable button again to prevent race condition (prevent spam button)
  // Context Menu (for feed filter), when tap somewhere else to dismiss, can activate image zoom as well in the same press. Workaround is to block the screen when menu is active, so when clicked out, the screen block goes away and we can zoom the image in the next click
  const [showScreenBlock, setShowScreenBlock] = useState(false);
  const [isPostsLoading, setIsPostsLoading] = useState(false); // posts paginated by post loader batch size
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh
  const [postPropsList, setPostPropsList] = useState<BasePostExternalProps[]>([]); // the posts in the post loader need to be assigned a state
  const [isOrgDescriptionHidden, setIsOrgDescriptionHidden] = useState(false); // when scroll down on filter _org, hide org description
  const [orgDescriptionHeight, setOrgDescriptionHeight] = useState(0); // need to measure the view that contains the org description dynamically, so we know how far to move to hide it

  const { height } = useWindowDimensions();
  const { user, appStates } = useGlobalContext();
  const params = useLocalSearchParams();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const positionAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const widthAnim = useRef(new Animated.Value(0)).current;
  const heightAnim = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const isFocused = useIsFocused();
  // We instantiate a post loader for every feed on the stack (for example, we navigate from home to org page, now there are 2 post loaders)
  // Need to instantiate with feed filter and key if needed (if key not needed, use empty string), as well as university domain, following list, and interest list
  const postLoader = useRef(new GathrPostLoader({ filterType: filterTypeState, filterKey: filterKeyState }, user.email, user.following, user.tags)).current;

  const loadPosts = async () => { // load posts and then set state to the loaded posts
    if (orgProps.injectedPost) { // single post view
      setPostPropsList([JSON.parse(orgProps.injectedPost)]);
      return;
    }
    if (postLoader.isLoading || postLoader.noMoreLeft) return;
    setIsPostsLoading(true);
    await postLoader.getPosts();
    setPostPropsList(postLoader.postPropsList);
    setIsPostsLoading(false);
  };

  const reloadFeed = async () => { // reset post loader list and load again
    setIsPullRefreshing(true);
    postLoader.reset();
    postLoader.orgs = user.following;
    postLoader.tags = user.tags;
    await loadPosts();
    setIsPullRefreshing(false);
  };

  const joinLeaveOrgHelper = (isJoining: boolean) => { // join or leave org depending on state
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsJoined(isJoining); // set state pre-emptively assuming API call success
    InstagramProfileCache.cache[filterKeyState].isMember = isJoining; // need to cache this action
    setIsOrgJoinLeaveDisabled(true);
    joinLeaveOrg(isJoining, filterKeyState).then((isSuccess) => {
      setIsOrgJoinLeaveDisabled(false);
      if (!isSuccess) {
        setIsJoined(!isJoining); // but if failed, fall back
        InstagramProfileCache.cache[filterKeyState].isMember = !isJoining;
      }
    });
  };

  const handleZoomDismiss = () => { // zoom out
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;
    const actualAspectRatio = zoomImageData.imageSource.height / zoomImageData.imageSource.width;
    let ratioScale = 1;
    if (actualAspectRatio > feedConstants.IMAGE_MAX_ASPECT_RATIO) {
      ratioScale = feedConstants.IMAGE_MAX_ASPECT_RATIO / actualAspectRatio;
    }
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
        toValue: zoomImageData.size * actualAspectRatio * ratioScale,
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
      setZoomImageData(null); // on animation complete, reset zoom image data
    });
  };

  const loadPostsIfLastPostInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<BasePostExternalProps>[] }) => {
    if (viewableItems.length === 0 || postLoader.postPropsList.length === 0) return;
    // if last post is visible in the flatlist, then call the post loader
    if (viewableItems[viewableItems.length - 1].index === postLoader.postPropsList.length - 1) loadPosts();
  }, []);

  useEffect(() => {
    loadPosts(); // initial post load on mount
    // if we are on an org page, then we need to retrieve whether we are a member or not (this is cached)
    filterTypeState === "_org" && InstagramProfileCache.getProfileById(filterKeyState).then((profile) => {
      if (!profile) return;
      setIsJoined(profile.isMember);
    });
    
    setTimeout(() => {
      showTutorialMessage("firstHomeLoad", "You can browse upcoming events on this page. Use the Calendar Button on each event to receive updates about it!", "Welcome to Gathr!");
    }, 2000);
  }, []);

  useEffect(() => { // zoom in image
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;
    // clamp image aspect ratio so images that are too tall don't take up entire screen
    const actualAspectRatio = zoomImageData.imageSource.height / zoomImageData.imageSource.width;
    let ratioScale = 1;
    if (actualAspectRatio > feedConstants.IMAGE_MAX_ASPECT_RATIO) {
      ratioScale = feedConstants.IMAGE_MAX_ASPECT_RATIO / actualAspectRatio;
    }
    positionAnim.setValue({ x: zoomImageData.startX, y: zoomImageData.startY });
    widthAnim.setValue(zoomImageData.size);
    heightAnim.setValue(zoomImageData.size * actualAspectRatio * ratioScale);
    fadeAnim.setValue(0);//fadeAnim.setValue(0);

    Animated.parallel([
      Animated.timing(positionAnim, {
        toValue: { x: 0, y: height / 2 - (zoomImageData.size + 16) * actualAspectRatio * ratioScale / 2 },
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
        toValue: (zoomImageData.size + 16) * actualAspectRatio * ratioScale,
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

  useEffect(() => { // deep link handling
    if (backgroundToActiveOrUnknown(appStates)) {
      if (params.formId) {
        router.dismissTo("home");
        WebBrowser.openBrowserAsync(`https://docs.google.com/forms/d/${params.formId}/viewform?entry.0=${user.name}&entry.1=${user.email}`);
      } else if (params.post) {
        goToBasePost(params.post as string, user.email);
      }
    }
  }, [appStates]);

  useEffect(() => {
    if (!isFocused || postLoader.postPropsList.length === 0) return;
    postLoader.propagateAttendanceCache().then(() => {
      setPostPropsList(postLoader.postPropsList);
    });
  }, [isFocused]);

  return (
    <>
    {/* HEADER */}
      <FixedSafeAreaView className="bg-appBackground2 z-10" disableBottomSafeArea>
        {/* ORGANIZATION FILTER NOT ON ROOT HOME VIEW */}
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
                  <Text className="text-appSecondary font-light">{`${orgProps.memberCount} member${orgProps.memberCount === "1" ? "" : "s"}`}</Text>
                </View>
              </View>
              <TouchableOpacity
                disabled={isOrgJoinLeaveDisabled}
                className={`flex-row items-center justify-center pl-4 pr-2 h-full ${isOrgJoinLeaveDisabled ? "opacity-40" : ""}`}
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
            {/* INTEREST FILTER NOT ON ROOT HOME VIEW (Currently unused since interest filters are directly accessed on root home view)*/}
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
              {/* MAIN HOME HEADER */}
              <Text className="text-appPrimary font-MABlackItalic text-3xl mr-auto">Gathr</Text>
              {/* Options for dropdown */}
              <ContextMenu
                dropdownMenuMode
                disabled={zoomImageData !== null}
                actions={filterOptions.map((option) => ({
                  title: option, // the 3 options defined above
                  selected: option === filterTypeState, // show check mark (ios)
                  // actions: For "Your Interest", we need a sub-menu, in which we map over the interests (plus "All")
                  actions: option !== "Your Interests" ? undefined : (["All"]).concat(user.tags).map((tag) => ({
                    title: tag, // interest name
                    selected: (filterTypeState === "Your Interests" && tag === "All") || filterKeyState === tag, // the filter key is equal to the interest if in _interest type
                  }))
                }))}
                onPress={((e) => {
                  setShowScreenBlock(false); // to allow zoom image to be pressed
                  if (e.nativeEvent.indexPath.length > 1) { // in sub-menu, so "_interest" or "Your Interests"
                    if (e.nativeEvent.name === "All") { // all interests, so "Your Interest" filter
                      if (filterTypeState === "Your Interests") return;
                      setFilterTypeState("Your Interests");
                      setFilterKeyState("");
                      postLoader.reset({ filterType: "Your Interests", filterKey: "" });
                    } else { // specific interest, so "_interest"
                      if (e.nativeEvent.name === filterKeyState) return;
                      setFilterTypeState("_interest");
                      setFilterKeyState(e.nativeEvent.name);
                      postLoader.reset({ filterType: "_interest", filterKey: e.nativeEvent.name });
                    }
                    loadPosts();
                  } else {
                    if (e.nativeEvent.name === filterTypeState) return; // either "All" or "Your Orgs"
                    setFilterTypeState(e.nativeEvent.name as FeedFilterChoice);
                    postLoader.reset({ filterType: e.nativeEvent.name as FeedFilterChoice, filterKey: "" });
                    loadPosts();
                  }
                })}
                onCancel={() => { setShowScreenBlock(false); }} // hide screen block so we can interact again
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
          style={{ paddingTop: orgDescriptionHeight + 16 }} // if in "_org" filter, need extra padding at top since description is absolutely positioned
          contentContainerStyle={{ paddingBottom: orgDescriptionHeight }}
          className="bg-appBackground"
          showsVerticalScrollIndicator={false}
          data={postPropsList}
          keyExtractor={(_, index) => index.toString()}
          renderItem={({ item, index }) => (
            <BasePost
              key={index}
              {...item}
              idx={index}
              zoomIdx={zoomImageData?.idx ?? null}
              setZoomImageData={setZoomImageData}
            />
          )}
          ListEmptyComponent={ // shows a spinner on the first load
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
            // hide organization description if scrolled down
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
        {/* Org description */}
        {filterTypeState === "_org" &&
          <View
            onLayout={(e) => {
              setOrgDescriptionHeight(e.nativeEvent.layout.height);
            }}
            className="absolute w-full left-0 bg-appBackground2"
            style={{ top: isOrgDescriptionHidden ? -orgDescriptionHeight : 0 }}
          >
            <Text className="text-appPrimary font-light mx-4 mb-1">{orgProps.description}</Text>
            <Text className="font-bold text-appSecondary mx-4 mb-3" onPress={() => {
              InstagramProfileCache.getProfileById(filterKey).then((cacheItem) => {
                if (cacheItem === null) return;
                Linking.openURL(`mailto:${cacheItem.mostRecentAdmin}?subject=${cacheItem.username} - Reaching Out`);
              })
            }}>Contact</Text>
          </View>
        }
      </View>
      {/* Show zoomable image if present */}
      {zoomImageData && zoomImageData.imageSource && (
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
                <Image
                  contentFit="contain"
                  className="rounded-md"
                  style={{ width: "100%", height: "100%" }}
                  source={zoomImageData.imageSource}
                />
              </Animated.View>
            </Zoomable>
          </Pressable>
        </>
      )}
      {/* Block the screen when context menu active */}
      {showScreenBlock && <View className="absolute bg-transparent w-screen h-screen" />}
    </>
  );
};

export default HomeView;