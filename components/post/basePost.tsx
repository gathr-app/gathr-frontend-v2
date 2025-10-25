import { View, Text, TouchableOpacity, useWindowDimensions, Pressable, Animated, Platform } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { Image, ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";
import { AnimationFunction, limitTranslateBySwipeDirection, Notifier } from "react-native-notifier";

import { RsvpStatus, BasePostProps } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { FeedImageOrVideo } from "../dynamicImage";
import Carousel from "../Carousel";
import { addEvent, joinLeaveOrg } from "@/utils/api/user";
import { ProfileCache, RsvpCache } from "@/utils/cache";
import ContextMenu from "react-native-context-menu-view";
import { aspectRatioFromMediaItem, createEventFromGathrPostData, EventEmitHandler, findEventInCalendar, formatDateLocal, handleError, requestAllBasePermissions } from "@/utils/helpers";
import { deleteEventAsync, Event } from "expo-calendar";
import { FixedSafeAreaView } from "../fixedSafeAreaView";
import { tutorialOverlayRef } from "../tutorialOverlay";
import { BlurView } from "expo-blur";
import AsyncStorage from "@react-native-async-storage/async-storage";
import colors from "@/colors";
import Reanimated, { createAnimatedComponent, EntryAnimationsValues, EntryExitAnimationFunction, ExitAnimationsValues, FlipInEasyX, FlipOutEasyX, LinearTransition, SlideInUp, SlideOutUp, StretchInY, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";

const CustomEntering: EntryExitAnimationFunction = (
  values: EntryAnimationsValues
) => {
  "worklet";
  const animations = {
    originY: withTiming(values.targetGlobalOriginY, { duration: 300 }),
    opacity: withTiming(1, { duration: 300 }),
  };
  const initialValues = {
    originY: values.targetGlobalOriginY - values.targetHeight / 2,
    opacity: 0,
  };
  return {
    initialValues,
    animations,
  };
};

const CustomExiting: EntryExitAnimationFunction = (
  values: ExitAnimationsValues
) => {
  "worklet";
  const animations = {
    originY: withTiming(values.currentGlobalOriginY - values.currentHeight / 2, { duration: 300 }),
    opacity: withTiming(0, { duration: 300 }),
  };
  const initialValues = {
    originY: values.currentGlobalOriginY,
    opacity: 1,
  };
  return {
    initialValues,
    animations,
  };
};

export const slideWithOpacity: AnimationFunction = ({ // override default animations.slide to get opacity
  swipeDirection,
  animationState,
  hiddenTranslateXValue,
  hiddenTranslateYValue,
  swipeTranslationX,
  swipeTranslationY,
  shakingTranslationX,
  shakingTranslationY,
}) => {
  const invertedState = Animated.subtract(1, animationState);
  const animationTranslateX = Animated.multiply(
    invertedState,
    hiddenTranslateXValue
  );
  const animationTranslateY = Animated.multiply(
    invertedState,
    hiddenTranslateYValue
  );
  const { translateX, translateY } = limitTranslateBySwipeDirection({
    swipeDirection,
    translateX: swipeTranslationX,
    translateY: swipeTranslationY,
  });
  return {
    opacity: Animated.multiply(animationState, Animated.multiply(animationState, animationState)),
    transform: [
      {
        translateX: Animated.add(
          animationTranslateX,
          Animated.add(translateX, shakingTranslationX)
        ),
      },
      {
        translateY: Animated.add(
          animationTranslateY,
          Animated.add(translateY, shakingTranslationY)
        ),
      },
    ],
  };
};

// [status, display text] mapping
export const rsvpStatusText: Record<RsvpStatus, [string, string, string]> = {
  accepted: [
    "Attending",
    colors.appPrimary,
    "event-available"
  ],
  declined: [
    "Not Attending",
    colors.appPrimary,
    "event-busy",
  ],
  tentative: [
    "Maybe Attending",
    colors.appPrimary,
    "today"
  ],
  notResponded: [
    "RSVP",
    colors.appPrimary,
    "calendar-month"
  ],
  notInvited: [
    "Add Event",
    colors.appPrimary,
    "calendar-month"
  ],
};

const JoinOrgNotif: React.FC<{ orgName: string }> = ({ orgName }) => {

  useEffect(() => {
    const unsub = EventEmitHandler.on("joinOrgNotifPressed", () => {
      setClicked(true);
    });
    return unsub;
  }, []);
  const [clicked, setClicked] = useState(false);

  return (
    <FixedSafeAreaView disableTopSafeArea pointerEvents="none">
      <Pressable className="bg-appForeground mx-auto mb-14 px-4 py-2 rounded-full flex flex-row items-center justify-center">
        <MaterialIcons
          name={clicked ? "check-circle" : "add-circle"}
          color={colors.appPrimary}
          size={20}
        />
        <Text className="text-appPrimary text-sm text-center ml-2">{`Join ${orgName}`}</Text>
      </Pressable>
    </FixedSafeAreaView>
  )
}

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, setZoomImageData, profileCache, gathrPostData, rsvpStatus }) => {

  const { user, setUser } = useGlobalContext();

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [rsvpStatusState, setRsvpStatusState] = useState<RsvpStatus>(rsvpStatus);

  const initialBioClipDimensions = { width: 38, height: 38 };
  const [bioExpanded, setBioExpanded] = useState(false);
  const [bioClipTargetDimensions, setBioClipTargetDimensions] = useState<{ width: number, height: number }>(initialBioClipDimensions);

  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(gathrPostData.mediaUrls.length).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);
  const { width } = useWindowDimensions();
  const feedMediaWidth = width - 16;
  const carouselContainerRef = useRef<View>(null);
  const imgSourcesRef = useRef<(ImageSource | null)[]>([]);
  const router = useRouter();
  const isExpired = useRef(new Date().getTime() > gathrPostData.endDate);
  const pathname = usePathname();
  
  useEffect(() => {
    Promise.all(gathrPostData.mediaUrls.map(async (item) => {
      if (item.type === "image") {
        return await Image.loadAsync(item.url);
      }
      return null;
    })).then((imgSources) => { imgSourcesRef.current = imgSources; });
    const unsub = EventEmitHandler.on("feedItemViewChange", () => { Notifier.clearQueue(true); });
    return unsub;
  }, []);
  useEffect(() => {
    const unsub = EventEmitHandler.on("postLongPress", (idx_: number, pressed: boolean) => {
      if (idx_ === idx) {
        if (pressed) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
        }
        setBioExpanded(pressed);
      }
    });
    return unsub;
  }, []);

  useEffect(() => { // when postloader propagates rsvp cache change, need to reflect
    setRsvpStatusState(rsvpStatus)
  }, [rsvpStatus]);

  const eventAddHelper = async (newRsvpStatus: RsvpStatus) => {
    if (isExpired.current) return;
    const oldRsvpStatus = rsvpStatusState;
    if (oldRsvpStatus === newRsvpStatus) return;
    setRsvpStatusState(newRsvpStatus);
    RsvpCache.setRsvpCacheForEmail(gathrPostData.docId, user.email, newRsvpStatus);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    let createdEvtId: string | null = null;
    let deletedEvt: Event | null = null;
    if ((newRsvpStatus === "accepted" || newRsvpStatus === "tentative") && (oldRsvpStatus === "notInvited" || oldRsvpStatus === "declined")) {
      createdEvtId = await createEventFromGathrPostData(gathrPostData);
    } else if (newRsvpStatus === "declined") {
      deletedEvt = await findEventInCalendar(gathrPostData);
      if (deletedEvt === null) return;
      await deleteEventAsync(deletedEvt.id);
    } else if ((newRsvpStatus === "accepted" || newRsvpStatus === "tentative") && (oldRsvpStatus === "notResponded")) {
      // This is a fail-safe, as rsvp pending events should already be on the calendar.
      // But Apple says that background tasks are "not guaranteed to be delivered"
      // so there is a chance the calendar notif never arrives due to low battery, etc
      // Ideally, this block is never executed
      const ideallyFoundEvt = await findEventInCalendar(gathrPostData);
      if (ideallyFoundEvt === null) {
        await createEventFromGathrPostData(gathrPostData);
      }
    }
    if (newRsvpStatus === "accepted" && oldRsvpStatus === "notInvited" && !profileCache.isMember) {
      setTimeout(() => {
        Notifier.showNotification({
          position: "bottom",
          id: profileCache.fullName,
          duplicateBehavior: "ignore",
          animationFunction: slideWithOpacity,
          Component: () => <JoinOrgNotif orgName={profileCache.fullName} />,
          hideOnPress: false,
          onPress: async () => {
            const granted = await requestAllBasePermissions(true);
            if (!granted) return;
            EventEmitHandler.emit("joinOrgNotifPressed");
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            ProfileCache.cache[gathrPostData.orgId].isMember = true;
            ProfileCache.cache[gathrPostData.orgId].memberCount += 1;
            setUser((user) => ({ ...user, following: [...user.following, gathrPostData.orgId] }) );
            setTimeout(() => {
              Notifier.clearQueue(true);
            }, 1000);
            joinLeaveOrg(true, gathrPostData.orgId).then((isSuccess) => {
              if (!isSuccess) {
                ProfileCache.cache[gathrPostData.orgId].isMember = false;
                ProfileCache.cache[gathrPostData.orgId].memberCount -= 1;
                setUser((user) => ({
                  ...user,
                  following: user.following.filter((orgId) => orgId !== gathrPostData.orgId),
                }));
                handleError(`Failed to join ${profileCache.fullName}`);
              }
            });
          },
          duration: 5000
        });
      }, 500);
    }
    const isSuccess = await addEvent(gathrPostData.docId, newRsvpStatus);
    if (!isSuccess) { // fallback if failed
      RsvpCache.setRsvpCacheForEmail(gathrPostData.docId, user.email, oldRsvpStatus);
      setRsvpStatusState(oldRsvpStatus);
      if (createdEvtId !== null) {
        await deleteEventAsync(createdEvtId);
      } else if (deletedEvt !== null) {
        await createEventFromGathrPostData(gathrPostData);
      }
    }
  };

  return (
    <View className="mb-12">
      <View
        className="mx-2 overflow-hidden z-10 relative"
        onLayout={async (e) => {
          if (idx !== 0) return;
          const target = e.currentTarget;
          const shownTutorial = await AsyncStorage.getItem("tut_firstFeedLoad");
          if (shownTutorial === "1") return;
          AsyncStorage.setItem("tut_firstFeedLoad", "1");
          await new Promise((res) => { setTimeout(res, 500); });
          target.measure((_, __, ___, h, px, py) => {
            tutorialOverlayRef.current?.show([
              {
                ovalX: px,
                ovalY: py + h - 40,
                ovalWidth: 100,
                ovalHeight: 40,
                text: "Add events you're interested in to your calendar",
                textY: py + h - 170,
              },
              {
                ovalX: px + 10,
                ovalY: py + 10,
                ovalWidth: 20,
                ovalHeight: 20,
                text: "Learn more about an organization and follow them to stay updated",
                textY: py + 70,
              },
              {
                ovalX: px,
                ovalY: py - 50,
                ovalWidth: 120,
                ovalHeight: 20,
                text: "Filter events by your preferences",
                textY: py + 20,
              }
            ]);
          })
        }}
      >
        <Pressable
          delayLongPress={200}
          onLongPress={() => { EventEmitHandler.emit("postLongPress", idx, true); }}
          onPressOut={() => { EventEmitHandler.emit("postLongPress", idx, false); }}
          onPress={() => {
            if (zoomIdx !== null || imgSourcesRef.current.length === 0) return;
            if (carouselIdx === undefined) return;
            if (imgSourcesRef.current[carouselIdx] === null) return;
            carouselContainerRef.current?.measure((_, __, ___, height, pageX, pageY) => {
              let imgTopOffset = 0
              if (imgSourcesRef.current.length > 0) {
                const [, aspectRatio] = aspectRatioFromMediaItem(gathrPostData.mediaUrls[carouselIdx]);
                const imgActualHeight = feedMediaWidth * aspectRatio.actual * aspectRatio.scale;
                imgTopOffset = (height - imgActualHeight) / 2;
              }
              setZoomImageData({
                idx: idx,
                startX: pageX,
                startY: pageY + imgTopOffset,
                size: feedMediaWidth,
                imageSource: imgSourcesRef.current[carouselIdx],
              });
            });
          }}
        >
          <View
            className={`${isDescriptionShown ? "rounded-t-md" : "rounded-md"} overflow-hidden`}
            onLayout={() => {}}
            ref={carouselContainerRef}
          >{/* https://github.com/facebook/react-native/issues/29712 */}
            <Carousel
              carouselIdx={carouselIdx}
              setCarouselIdx={setCarouselIdx}
              itemContainerStyle={{justifyContent: "center", backgroundColor: colors.appBackground2 + "80"}}
            >
              {gathrPostData.mediaUrls.map((item, idx_) => (
                <FeedImageOrVideo
                  key={idx_}
                  feedIdx={idx}
                  isInCarouselView={idx_ === carouselIdx}
                  mediaItem={item}
                  width={feedMediaWidth}
                />
              ))}
            </Carousel>
          </View>
        </Pressable>
        <Reanimated.View layout={LinearTransition.springify(400)} className={`absolute top-0 left-0 mx-1 mt-1 overflow-hidden rounded-xl`} style={bioExpanded ? bioClipTargetDimensions : initialBioClipDimensions}>
          <View
            className="overflow-hidden android:bg-appBackground2/40"
            style={bioClipTargetDimensions}
          >
            <TouchableOpacity
              onPress={() => {
                router.push({
                  pathname: `/${pathname.split("/")[1]}/orgPage`,
                  params: {
                    filterType: "_org",
                    filterKey: gathrPostData.orgId,
                    shortName: profileCache.shortName,
                    description: profileCache.bio,
                    pfpUrl: encodeURI(profileCache.profilePicUrl),
                    memberCount: profileCache.memberCount,
                  }
                });
              }}
            >
              <BlurView
                intensity={Platform.OS === "android" ? 0 : undefined}
                className="p-1 w-full"
              >
                <View className="items-start justify-start">
                  <View className="flex-row items-center">
                    <Image className="rounded-full" style={{ width: 30, height: 30 }} source={{ uri: profileCache.profilePicUrl }} />
                    <Text className="text-appPrimary font-bold mx-2">{profileCache.fullName}</Text>
                  </View>
                  <Text className="text-appPrimary my-2 mx-1">{profileCache.bio}</Text>
                </View>
              </BlurView>
            </TouchableOpacity>
          </View>
        </Reanimated.View>
        <View pointerEvents="none"
          className="opacity-0 absolute top-0 left-0 mx-1 mt-1 border border-appPrimary/20 rounded-xl overflow-hidden android:bg-appBackground2/40"
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setBioClipTargetDimensions({ width, height });
          }}
        >
          <TouchableOpacity
            onPress={() => {
              router.push({
                pathname: `/${pathname.split("/")[1]}/orgPage`,
                params: {
                  filterType: "_org",
                  filterKey: gathrPostData.orgId,
                  shortName: profileCache.shortName,
                  description: profileCache.bio,
                  pfpUrl: encodeURI(profileCache.profilePicUrl),
                  memberCount: profileCache.memberCount,
                }
              });
            }}
          >
            <BlurView
              intensity={Platform.OS === "android" ? 0 : undefined}
              className="p-1 w-full"
            >
              <View className="items-start justify-start">
                <View className="flex-row items-center">
                  <Image className="rounded-full" style={{ width: 30, height: 30 }} source={{ uri: profileCache.profilePicUrl }} />
                  <Text className="text-appPrimary font-bold mx-2">{profileCache.fullName}</Text>
                </View>
                <Text className="text-appPrimary my-2 mx-1">{profileCache.bio}</Text>
              </View>
            </BlurView>
          </TouchableOpacity>
        </View>
        
        <View className="absolute bottom-0 flex-row justify-between w-full" pointerEvents="box-none">
          <ContextMenu
            disabled={rsvpStatusState === "notInvited" || isExpired.current}
            dropdownMenuMode
            className=""
            actions={rsvpStatusState === "notInvited" ? [
              {title: "Attending"},
              {title: "Maybe"},
            ] : [
              {title: "Attending"},
              {title: "Maybe"},
              {title: "Not Attending"},
            ]}
            onPress={(e) => {
              const idx = e.nativeEvent.index;
              requestAllBasePermissions(true).then((granted) => {
                if (granted) {
                  eventAddHelper(
                    (["accepted", "tentative", "declined"] as RsvpStatus[])[idx]
                  );
                }
              });
            }}
          >
            <TouchableOpacity
              className="p-2"
              disabled={rsvpStatusState !== "notInvited" || isExpired.current}
              onPress={() => {
                requestAllBasePermissions(true).then((granted) => {
                  if (granted) {
                    eventAddHelper("accepted");
                  }
                });
              }}
            >
              <View className="rounded-full mr-3 mt-3 overflow-hidden border border-appPrimary/20 android:bg-appBackground2/40">
                <BlurView intensity={Platform.OS === "android" ? 0 : undefined} className="flex-row items-center p-1">
                  <MaterialIcons
                    color={isExpired.current ? colors.appSecondary : rsvpStatusText[rsvpStatusState][1]}
                    name={isExpired.current ? "event-busy" : rsvpStatusText[rsvpStatusState][2] as keyof typeof MaterialIcons.glyphMap}
                    size={25}
                  />
                  {isExpired.current ?
                    <Text className="text-appSecondary mx-1 font-semibold">Expired</Text> :
                    <Text style={{color: rsvpStatusText[rsvpStatusState][1]}} className="mx-1 font-semibold">{rsvpStatusText[rsvpStatusState][0]}</Text>
                  }
                </BlurView>
              </View>
            </TouchableOpacity>
          </ContextMenu>
          {gathrPostData.description !== null &&
            <TouchableOpacity
              className="p-2"
              onPress={() => { setIsDescriptionShown(!isDescriptionShown); }}>
              <View className="ml-3 mt-3 rounded-full overflow-hidden border border-appPrimary/20 android:bg-appBackground2/40">
                <BlurView intensity={Platform.OS === "android" ? 0 : undefined} className="p-1">
                  <MaterialIcons
                    color={colors.appPrimary}
                    name={isDescriptionShown ? "close" : "keyboard-arrow-down"}
                    size={25}
                  />
                </BlurView>
              </View>
            </TouchableOpacity>
          }
        </View>
        {carouselSelectionIndication.length > 1 &&
          <View pointerEvents="none" className="absolute bottom-0 justify-center items-center w-full h-14">
            <View className="gap-[2] flex-row items-center flex-wrap" style={{maxWidth: 110}}>
              {carouselSelectionIndication.map((isSelected, idx_) =>
                <MaterialIcons
                  key={idx_}
                  color={colors.appPrimary}
                  name={isSelected ? "radio-button-checked" : "radio-button-unchecked"}
                  size={isSelected ? 10 : 8}
                />
              )}
            </View>
          </View>
        }
      </View>
      {isDescriptionShown &&
        <Reanimated.View entering={CustomEntering} exiting={CustomExiting} className={`bg-appBackground2 rounded-b-md mx-2 relative pt-1`}>
        
          <Text className="text-appSecondary mx-2 mt-4">{formatDateLocal(gathrPostData.startDate)}</Text>
        {/* <View className="flex-row mb-2 mx-2 items-end">
          <MaterialIcons
            color={colors.appSecondary}
            name="pin-drop"
            size={18}
          />
          <Text className="text-appSecondary ml-2">{gathrPostData.location}</Text>
        </View> */}
        {gathrPostData.description &&
          <Text className="text-appPrimary mx-2 mb-4 mt-3">
            {gathrPostData.description}
          </Text>
        }
        {gathrPostData.tags.length > 0 &&
          <View className="flex-row flex-wrap mx-2 mb-4">
            {
              gathrPostData.tags.map((tag, idx_) =>
                <TouchableOpacity
                  key={idx_}
                  className="rounded-full bg-appForeground/70 p-1 m-[2]"
                  onPress={() => {
                    router.push({
                      pathname: `/${pathname.split("/")[1]}/orgPage`,
                      params: {
                        filterType: "_interest",
                        filterKey: gathrPostData.tags[idx_],
                        shortName: profileCache.shortName,
                        description: profileCache.bio,
                        pfpUrl: encodeURI(profileCache.profilePicUrl),
                      }
                    });
                  }}
                >
                  <Text className="text-appPrimary font-light text-xs">{tag}</Text>
                </TouchableOpacity>
              )
            }
          </View>

        }
      </Reanimated.View>
      }
    </View>
  )
}

export default BasePost;

