import { FlatList, View, Text, RefreshControl, Animated, useWindowDimensions, Pressable, TouchableOpacity, Alert, Linking } from "react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Easing } from "react-native-reanimated";
import { ResumableZoom } from "react-native-zoom-toolkit"
import ContextMenu from "react-native-context-menu-view";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import BasePost from "@/components/post/basePost";
import { BasePostExternalProps, FeedFilterChoice, OrgProps, ZoomImageProps } from "@/utils/interfaces";
import { GathrPostLoader } from "@/utils/api/feed";
import { Spinner } from "@/components/progress";
import { useGlobalContext } from "@/app/_layout";
import { appConstants } from "@/utils/constants";
import { ProfileCache } from "@/utils/cache";
import { joinLeaveOrg } from "@/utils/api/user";
import { useIsFocused } from "@react-navigation/native";
import { EventEmitHandler, requestAllBasePermissions, requestReviewWithKey } from "@/utils/helpers";
import { GlobalData } from "@/utils/globalData";
import { GestureDetector } from "react-native-gesture-handler";
import colors from "@/colors";
import Reanimated, { LinearTransition } from "react-native-reanimated";
import { JoinOrgNotification, JoinOrgNotificationRef } from "./joinOrgToast";
import { useRsvpSheet, RsvpSheetOpenProps } from "./rsvpSheet";
import { FullWindowOverlay } from "react-native-screens";

// TAGS = INTERESTS (we're too far into development to rename everything)
// options for the filter dropdown
// "Your Interests": All interests under the global context user tags
// "Your Orgs": All followed orgs under the global context user following
// "All": All posts (no filter)
// "_org": Filter for particular org (not available on root home view, but rather pushed onto orgPage.js which routes back here)
// "_interest": Filter for a particular interest
const filterOptions: FeedFilterChoice[] = ["All", "Your Orgs", "Your Interests"];
const animationDuration = 300; // animation duration for image zoom

const HomeView: React.FC<OrgProps> = ({ filterType = "All", filterKey = "", isHomePage = true, ...orgProps }) => {
  const { openRsvpSheet, isRsvpSheetPresented, RsvpSheetComponent } = useRsvpSheet();
  const [zoomImageData, setZoomImageData] = useState<ZoomImageProps | null>(null); // zoom images are absolutely postioned on the actual post image, so we need to store the dimensions, location, and image itself
  const [filterTypeState, setFilterTypeState] = useState<FeedFilterChoice>(filterType); // filter types as described above, but _org and _interest require a filter key
  const [filterKeyState, setFilterKeyState] = useState<string>(filterKey); // for type _org and _interest, the string that represents the respective org or interest we filter by
  const [isJoined, setIsJoined] = useState(Object.hasOwn(ProfileCache.cache, filterKeyState)); // has subscribed to org
  const [isOrgJoinLeaveDisabled, setIsOrgJoinLeaveDisabled] = useState(false); // clicking on join/leave, we need to wait for api call response before we enable button again to prevent race condition (prevent spam button)
  // Context Menu (for feed filter), when tap somewhere else to dismiss, can activate image zoom as well in the same press. Workaround is to block the screen when menu is active, so when clicked out, the screen block goes away and we can zoom the image in the next click
  const [isPostsLoading, setIsPostsLoading] = useState(false); // posts paginated by post loader batch size
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh
  const [postPropsList, setPostPropsList] = useState<BasePostExternalProps[]>([]); // the posts in the post loader need to be assigned a state
  const [orgDescriptionHeight, setOrgDescriptionHeight] = useState(0); // need to measure the view that contains the org description dynamically, so we know how far to move to hide it
  const [memberCountState, setMemberCountState] = useState<number | undefined>(orgProps.memberCount === undefined ? undefined : orgProps.memberCount);

  const { height } = useWindowDimensions();
  const { user, setUser } = useGlobalContext();
  const orgDescriptionTopAnim = useRef(new Animated.Value(0)).current;
  const isOrgDescriptionHiddenRef = useRef(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const positionAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const widthAnim = useRef(new Animated.Value(0)).current;
  const heightAnim = useRef(new Animated.Value(0)).current;
  const flatListRef = useRef<Reanimated.FlatList<BasePostExternalProps>>(null);
  const joinOrgToastRef = useRef<JoinOrgNotificationRef>(null);
  const router = useRouter();
  const isFocused = useIsFocused();
  // We instantiate a post loader for every feed on the stack (for example, we navigate from home to org page, now there are 2 post loaders)
  // Need to instantiate with feed filter and key if needed (if key not needed, use empty string), as well as university domain, following list, and interest list
  const postLoader = useRef(null) as unknown as React.RefObject<GathrPostLoader>;
  if (postLoader.current == null) {
    postLoader.current = new GathrPostLoader({ filterType: filterTypeState, filterKey: filterKeyState }, user.email, user.following, user.tags)
  }

  const loadPosts = async (resetError = true) => { // load posts and then set state to the loaded posts
    if (orgProps.injectedPost) { // single post view
      setPostPropsList([orgProps.injectedPost]);
      return;
    }
    if (postLoader.current.isLoading || postLoader.current.noMoreLeft) return;
    setIsPostsLoading(true);
    if (resetError) {
      postLoader.current.errored = false;
    }
    await postLoader.current.getPosts();
    setPostPropsList(postLoader.current.postPropsList);
    setIsPostsLoading(false);
  };

  const reloadFeed = async () => { // reset post loader list and load again
    setIsPullRefreshing(true);
    postLoader.current.reset();
    postLoader.current.orgs = user.following;
    postLoader.current.tags = user.tags;
    await loadPosts();
    setIsPullRefreshing(false);
  };

  const joinLeaveOrgHelper = (isJoining: boolean) => { // join or leave org depending on state
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (isJoining && user.following.length > 0) {
      requestReviewWithKey("follow");
    }
    const memberIncrement = Number(isJoining) * 2 - 1;
    setIsJoined(isJoining); // set state pre-emptively assuming API call success
    setMemberCountState((curr) => curr! + memberIncrement);
    setIsOrgJoinLeaveDisabled(true);
    ProfileCache.cache[filterKeyState].isMember = isJoining; // need to cache this action
    ProfileCache.cache[filterKeyState].memberCount += memberIncrement;
    setUser((user) => ({
      ...user,
      following: isJoining ? [...user.following, filterKeyState] : user.following.filter((orgId) => orgId !== filterKeyState)
    }));
    joinLeaveOrg(isJoining, filterKeyState).then((isSuccess) => {
      setIsOrgJoinLeaveDisabled(false);
      if (!isSuccess) {
        setIsJoined(!isJoining); // but if failed, fall back
        setMemberCountState((curr) => curr! - memberIncrement);
        ProfileCache.cache[filterKeyState].isMember = !isJoining;
        ProfileCache.cache[filterKeyState].memberCount -= memberIncrement;
        setUser((user) => ({
          ...user,
          following: isJoining ? user.following.filter((orgId) => orgId !== filterKeyState) : [...user.following, filterKeyState]
        }));
      }
    });
  };

  const handleZoomDismiss = () => { // zoom out
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;
    const actualAspectRatio = zoomImageData.imageSource.height / zoomImageData.imageSource.width;
    let ratioScale = 1;
    if (actualAspectRatio > appConstants.FEED_IMAGE_MAX_ASPECT_RATIO) {
      ratioScale = appConstants.FEED_IMAGE_MAX_ASPECT_RATIO / actualAspectRatio;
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

  useEffect(() => {
    loadPosts(); // initial post load on mount
    // if we are on an org page, then we need to retrieve whether we are a member or not (this is cached)
    if (filterTypeState === "_org") {
      ProfileCache.getProfileById(filterKeyState).then((profile) => { setIsJoined(profile.isMember); });
    }
  }, []);

  useEffect(() => { // zoom in image
    if (!zoomImageData?.imageSource?.height || !zoomImageData.imageSource.width) return;
    // clamp image aspect ratio so images that are too tall don't take up entire screen
    const actualAspectRatio = zoomImageData.imageSource.height / zoomImageData.imageSource.width;
    let ratioScale = 1;
    if (actualAspectRatio > appConstants.FEED_IMAGE_MAX_ASPECT_RATIO) {
      ratioScale = appConstants.FEED_IMAGE_MAX_ASPECT_RATIO / actualAspectRatio;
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

  useEffect(() => { // changing rsvp on calendar tab should propagate changes in this view. Also, if user updated their tags or orgs, need to reflect that here as well
    postLoader.current.orgs = user.following;
    postLoader.current.tags = user.tags;
    if (postLoader.current.postPropsList.length === 0) return;
    postLoader.current.propagateRsvpCache().then(() => {
      setPostPropsList(postLoader.current.postPropsList);
    });
  }, [isFocused]);

  useEffect(() => { // clicking home button should reset feed filter
    const unsub1 = EventEmitHandler.on("homeTabPressed", () => {
      if (filterTypeState === "All") {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
        return;
      };
      setFilterTypeState("All");
      setFilterKeyState("");
      postLoader.current.reset({ filterType: "All", filterKey: "" });
      loadPosts();
    });
    const unsub2 = filterTypeState === "All" ? EventEmitHandler.on("promptJoinOrgToast", (orgId: string, shortName: string) => {
      joinOrgToastRef.current?.show(orgId, shortName);
      setTimeout(() => {
        joinOrgToastRef.current?.hide();
      }, 4000);
    }) : null;
    return () => {
      unsub1();
      unsub2?.();
    };
  }, [filterTypeState]);

  const flatListRenderItem = useCallback(({ item, index }: { item: BasePostExternalProps, index: number }) => (
    <BasePost
      {...item}
      idx={index}
      zoomIdx={zoomImageData?.idx ?? null}
      setZoomImageData={setZoomImageData}
      openRsvpSheet={openRsvpSheet}
      isRsvpSheetPresented={isRsvpSheetPresented}
    />
  ), [zoomImageData, setZoomImageData, openRsvpSheet, isRsvpSheetPresented])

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
                <MaterialIcons
                  color={colors.appPrimary}
                  name="arrow-back-ios-new"
                  size={25}
                  style={{ transform: [{ scaleY: 1.5 }] }}
                />
              </TouchableOpacity>
              <View className="flex-row items-center flex-1">
                {orgProps.pfpUrl &&
                  <Image className="rounded-full mr-3" source={{ uri: orgProps.pfpUrl }} style={{ width: 60, height: 60 }} />
                }
                <View className="gap-1">
                  <Text className="text-appPrimary font-semibold">{orgProps.shortName}</Text>
                  <Text className="text-appSecondary font-light">{`${memberCountState} member${memberCountState === 1 ? "" : "s"}`}</Text>
                </View>
              </View>
              <TouchableOpacity
                disabled={isOrgJoinLeaveDisabled}
                className={`flex-row items-center justify-center pl-4 pr-2 h-full ${isOrgJoinLeaveDisabled ? "opacity-40" : ""}`}
                onPress={async () => {
                  if (!isJoined) {
                    const granted = await requestAllBasePermissions(true);
                    if (!granted) return;
                  }
                  if (isJoined) {
                    Alert.alert(
                      `Leave ${orgProps.shortName}?`,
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
                <MaterialIcons
                  color={isJoined ? colors.appForeground : colors.appPrimary}
                  name={isJoined ? "check-circle" : "add-circle"}
                  size={25}
                />
                <Text className={`${isJoined ? "text-appForeground" : "text-appPrimary"} font-medium text-lg ml-1`}>{isJoined ? "Joined" : "Join"}</Text>
              </TouchableOpacity>
            </View>
            {/* INTEREST FILTER NOT ON ROOT HOME VIEW */}
          </View> : filterTypeState === "_interest" && !isHomePage ?
            <View className="flex-row items-center justify-center h-10 w-screen">
              <TouchableOpacity
                className="flex-row items-center pl-3 h-full"
                onPress={() => { router.dismiss(); }}
              >
                <MaterialIcons
                  color={colors.appPrimary}
                  name="arrow-back-ios-new"
                  size={20}
                  style={{ transform: [{ scaleY: 1.2 }] }}
                />
              </TouchableOpacity>
              <Text className="text-appPrimary font-bold text-2xl ml-1 mr-auto">{filterKeyState}</Text>
            </View> :
            <View className="flex-row items-center justify-center px-4 h-12 w-screen">
              {/* MAIN HOME HEADER */}
              <ContextMenu
                className="mr-auto flex-row items-center"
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
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  if (e.nativeEvent.indexPath?.length > 1) { // in sub-menu, so "_interest" or "Your Interests" (contrary to docstring the indexPath is undefined on Android so do not remove the nullish check)
                    if (e.nativeEvent.name === "All") { // all interests, so "Your Interest" filter
                      if (filterTypeState === "Your Interests") return;
                      setFilterTypeState("Your Interests");
                      setFilterKeyState("");
                      postLoader.current.reset({ filterType: "Your Interests", filterKey: "" });
                    } else { // specific interest, so "_interest"
                      if (e.nativeEvent.name === filterKeyState) return;
                      setFilterTypeState("_interest");
                      setFilterKeyState(e.nativeEvent.name);
                      postLoader.current.reset({ filterType: "_interest", filterKey: e.nativeEvent.name });
                    }
                    loadPosts();
                  } else {
                    if (e.nativeEvent.name === filterTypeState) return; // either "All" or "Your Orgs"
                    setFilterTypeState(e.nativeEvent.name as FeedFilterChoice);
                    setFilterKeyState("");
                    postLoader.current.reset({ filterType: e.nativeEvent.name as FeedFilterChoice, filterKey: "" });
                    loadPosts();
                  }
                })}
              >
                {(filterTypeState === "All" || filterTypeState === "Events Today") ?
                  <Text className="text-appPrimary font-MABlackItalic text-3xl">Gathr</Text> : filterTypeState === "_interest" ?
                    <Text className="text-appPrimary text-xl font-extrabold">{filterKeyState}</Text> :
                    <Text className="text-appPrimary text-xl font-extrabold">{filterTypeState}</Text>
                }
                <MaterialIcons
                  color={colors.appPrimary}
                  name="arrow-drop-down" size={35}
                />
              </ContextMenu>
              <TouchableOpacity className={`border border-appPrimary rounded-full px-2 py-1 ${filterTypeState === "Events Today" ? "bg-appPrimary" : ""}`} onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const newFilter = filterTypeState === "Events Today" ? "All" : "Events Today"
                setFilterTypeState(newFilter);
                setFilterKeyState("");
                postLoader.current.reset({ filterType: newFilter as FeedFilterChoice, filterKey: "" });
                loadPosts();
              }}>
                <Text className={`${filterTypeState === "Events Today" ? "text-appBackground2" : "text-appPrimary"} text-xs`}>Events Today</Text>
              </TouchableOpacity>
            </View>
        }
      </FixedSafeAreaView>
      <View className="relative flex-1">
        <GestureDetector gesture={GlobalData.nativeScrollGesture}>
          <Reanimated.FlatList
            itemLayoutAnimation={LinearTransition}
            ref={flatListRef}
            style={{ paddingTop: orgDescriptionHeight + 16 }} // if in "_org" filter, need extra padding at top since description is absolutely positioned
            contentContainerStyle={{ paddingBottom: orgDescriptionHeight, flexGrow: 1 }}
            className="bg-appBackground"
            showsVerticalScrollIndicator={false}
            data={postPropsList}
            keyExtractor={(_, index) => index.toString()}
            renderItem={flatListRenderItem}
            ListEmptyComponent={ // shows a spinner on the first load
              isPullRefreshing ? null : isPostsLoading ? (
                <View className="mt-6">
                  <Spinner />
                </View>
              ) : (
                <Text className="text-appPrimary italic text-sm mx-auto mb-auto">There's nothing here :(</Text>
              )
            }
            refreshControl={
              <RefreshControl
                enabled={!isPostsLoading}
                refreshing={isPullRefreshing}
                onRefresh={reloadFeed}
                progressViewOffset={orgDescriptionHeight}
              />
            }
            onEndReached={() => { loadPosts(false); }}
            onEndReachedThreshold={1}
            onScroll={(e) => {
              // hide organization description if scrolled down
              if (!orgDescriptionHeight || filterTypeState !== "_org") return;
              const { y } = e.nativeEvent.contentOffset;
              const shouldBeHidden = y > orgDescriptionHeight;
              if (isOrgDescriptionHiddenRef.current === shouldBeHidden) return;
              isOrgDescriptionHiddenRef.current = shouldBeHidden;
              Animated.timing(orgDescriptionTopAnim, {
                toValue: shouldBeHidden ? -orgDescriptionHeight : 0,
                duration: 200,
                useNativeDriver: false,
                easing: Easing.out(Easing.ease),
              }).start();
            }}
            onViewableItemsChanged={(info) => {
              const feedIndicesInView = info.viewableItems.map((item) => item.index).filter((idx) => idx !== null);
              if (feedIndicesInView.length === 0) return;
              const minVidIndex = Math.min(...feedIndicesInView);
              EventEmitHandler.emit("feedItemViewChange", minVidIndex);
              joinOrgToastRef.current?.hide()
            }}
            viewabilityConfig={{
              itemVisiblePercentThreshold: 100
            }}
            removeClippedSubviews={true}
            maxToRenderPerBatch={3}
            windowSize={7}
          />
        </GestureDetector>
        {/* Org description */}
        {filterTypeState === "_org" &&
          <Animated.View
            onLayout={(e) => {
              if (orgDescriptionHeight === 0) {
                setOrgDescriptionHeight(e.nativeEvent.layout.height);
              }
            }}
            className="absolute w-full left-0 bg-appBackground2"
            style={{ top: orgDescriptionTopAnim }}
          >
            {orgProps.description &&
              <Text className="text-appPrimary font-light mx-4 mb-1">{orgProps.description}</Text>
            }
            <Text className="font-bold text-appSecondary mx-4 mb-3" onPress={() => {
              ProfileCache.getProfileById(filterKey).then((cacheItem) => {
                Linking.openURL(`mailto:${cacheItem.mostRecentAdmin}?subject=${cacheItem.shortName} - Reaching Out`);
              })
            }}>Contact</Text>
          </Animated.View>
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
          <Pressable onPress={handleZoomDismiss} className="absolute z-10">
            <ResumableZoom
              panMode="friction"
              onPanEnd={(e) => {
                if (e.translationY > 50 && Math.abs(e.translationX) < 50) {
                  handleZoomDismiss();
                }
              }}
            >
              <Animated.View
                style={{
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
            </ResumableZoom>
          </Pressable>
        </>
      )}
      <JoinOrgNotification ref={joinOrgToastRef} />
      <RsvpSheetComponent />
    </>
  );
};

export default HomeView;