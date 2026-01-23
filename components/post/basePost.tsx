import { View, Text, TouchableOpacity, useWindowDimensions, Pressable, Animated, Platform, Linking } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { Image, ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";
import { AnimationFunction, limitTranslateBySwipeDirection } from "react-native-notifier";

import { RsvpStatus, BasePostProps, ProfileCacheItem, UserRsvpStatusMap } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { FeedImageOrVideo } from "../dynamicImage";
import Carousel from "../Carousel";
import { addEvent } from "@/utils/api/user";
import { RsvpCache } from "@/utils/cache";
import ContextMenu from "react-native-context-menu-view";
import { aspectRatioFromMediaItem, createEventFromGathrPostData, EventEmitHandler, findEventInCalendar, formatDateLocal, LINK_REGEX, requestAllBasePermissions } from "@/utils/helpers";
import { deleteEventAsync, Event } from "expo-calendar";
import { tutorialOverlayRef } from "../tutorialOverlay";
import { BlurView } from "expo-blur";
import AsyncStorage from "@react-native-async-storage/async-storage";
import colors from "@/colors";
import Reanimated, { EntryAnimationsValues, EntryExitAnimationFunction, ExitAnimationsValues, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { GlobalData } from "@/utils/globalData";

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

const CollapsibleBioContent = React.memo(({ profileCache }: { profileCache: ProfileCacheItem }) => (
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
));

const BlurViewAdapted: React.FC<{
  children: React.ReactNode,
  outerContainerClassName?: string,
  innerContainerClassName?: string,
}> = ({ children, outerContainerClassName, innerContainerClassName}) => (
  <View className={`rounded-full border border-appPrimary/20 android:bg-appBackground2/40 ${outerContainerClassName}`}>
    <View className="rounded-full overflow-hidden">
      <BlurView intensity={Platform.OS === "android" ? 0 : undefined} className={innerContainerClassName}>
        {children}
      </BlurView>
    </View>
  </View>
)

const openLink = (text: string) => {
  if (text.startsWith("http://") || text.startsWith("https://")) {
    Linking.openURL(text);
  } else {
    Linking.openURL("https://" + text);
  }
}

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, setZoomImageData, profileCache, gathrPostData, rsvpStatusMap }) => {

  const targetOccurrenceId = 0; // TODO: multiple occurrences

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [rsvpStatusMapState, setRsvpStatusMapState] = useState<UserRsvpStatusMap>(rsvpStatusMap);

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
  const isExpired = useRef(Date.now() > gathrPostData.endDate); // TODO: handle multiple occurrences
  const pathname = usePathname();
  const [linkTexts, linkIndices] = useMemo(() => {
    if (gathrPostData.description === null) return [[], []];
    const indices: { start: number, end: number, highlight: boolean }[] = [];
    const texts: { title: string }[] = [];
    const matches = [...gathrPostData.description.matchAll(LINK_REGEX)];
    let lastEnd = 0;
    matches.forEach((match) => {
      const start = match.index;
      const end = match.index + match[0].length;
      if (start !== 0) {
        indices.push({ start: lastEnd, end: start, highlight: false });
      }
      indices.push({ start, end, highlight: true });
      texts.push({ title: match[0] });
      lastEnd = end;
    });
    if (indices.length === 0) {
      indices.push({ start: 0, end: gathrPostData.description.length, highlight: false });
    } else if (lastEnd !== gathrPostData.description.length) {
      indices.push({ start: lastEnd, end: gathrPostData.description.length, highlight: false });
    }
    return [texts, indices];
  }, []);
  const linkIconOpacity = useSharedValue(1);
  useEffect(() => {
    linkIconOpacity.value = withTiming(isDescriptionShown ? 0 : 1, { duration: 300 });
  }, [isDescriptionShown]);
  const linkIconAnimatedStyle = useAnimatedStyle(() => ({
    opacity: linkIconOpacity.value,
  }));

  useEffect(() => {
    Promise.all(gathrPostData.mediaUrls.map(async (item) => {
      if (item.type === "image") {
        return await Image.loadAsync(item.url);
      }
      return null;
    })).then((imgSources) => { imgSourcesRef.current = imgSources; });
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
    setRsvpStatusMapState(rsvpStatusMap)
  }, [rsvpStatusMap]);

  const eventAddHelper = async (newRsvpStatus: RsvpStatus) => {
    if (isExpired.current) return;
    const oldRsvpStatus = rsvpStatusMapState[targetOccurrenceId];
    if (oldRsvpStatus === newRsvpStatus) return;
    const oldRsvpStatusMap = {...rsvpStatusMapState};
    const newRsvpStatusMap = {...rsvpStatusMapState};
    newRsvpStatusMap[targetOccurrenceId] = newRsvpStatus;
    setRsvpStatusMapState(newRsvpStatusMap);
    await RsvpCache.setRsvpCacheForSelf(gathrPostData.docId, targetOccurrenceId, gathrPostData.startDate, newRsvpStatus);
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
        EventEmitHandler.emit("promptJoinOrgToast", gathrPostData.orgId, profileCache.shortName);
      }, 500);
    }
    const isSuccess = await addEvent(gathrPostData.docId, newRsvpStatus);
    if (!isSuccess) { // fallback if failed
      await RsvpCache.setRsvpCacheForSelf(gathrPostData.docId, targetOccurrenceId, gathrPostData.startDate, oldRsvpStatus);
      setRsvpStatusMapState(oldRsvpStatusMap);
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
          const shownTutorial = await AsyncStorage.getItem("tut_firstFeedLoadv2");
          if (shownTutorial === "1") return;
          AsyncStorage.setItem("tut_firstFeedLoadv2", "1");
          await new Promise((res) => { setTimeout(res, 500); });
          target.measure((_, __, w, h, px, py) => {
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
                ovalX: px + 30,
                ovalY: py + 30,
                ovalWidth: w - 60,
                ovalHeight: h - 60,
                text: "Who's holding this event? Long-press the event flyer.",
                textY: py + h + 20,
              },
              {
                ovalX: px + 10,
                ovalY: py + 10,
                ovalWidth: 20,
                ovalHeight: 20,
                text: "Visit the organization's page and follow them to stay updated",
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
                GlobalData.orgProps = {
                  filterType: "_org",
                  filterKey: gathrPostData.orgId,
                  shortName: profileCache.shortName,
                  description: profileCache.bio,
                  pfpUrl: profileCache.profilePicUrl,
                  memberCount: profileCache.memberCount,
                };
                router.push(`/${pathname.split("/")[1]}/orgPage`);
              }}
            >
              <CollapsibleBioContent profileCache={profileCache} />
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
          <CollapsibleBioContent profileCache={profileCache} />
        </View>
        {linkTexts.length > 0 &&
          <View className="absolute top-0 right-0">
            <ContextMenu
              dropdownMenuMode
              actions={linkTexts}
              onPress={(e) => { openLink(e.nativeEvent.name); }}
            >
              <BlurViewAdapted outerContainerClassName="m-2" innerContainerClassName="p-1">
                <MaterialIcons
                  color={colors.appPrimary}
                  name="link"
                  size={25}
                  className="-rotate-45"
                />
              </BlurViewAdapted>
            </ContextMenu>
          </View>
        }
        <View className="absolute bottom-0 flex-row justify-between w-full" pointerEvents="box-none">
          <ContextMenu
            disabled={rsvpStatusMapState[targetOccurrenceId] === "notInvited" || isExpired.current}
            dropdownMenuMode
            actions={rsvpStatusMapState[targetOccurrenceId] === "notInvited" ? [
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
              disabled={rsvpStatusMapState[targetOccurrenceId] !== "notInvited" || isExpired.current}
              onPress={() => {
                requestAllBasePermissions(true).then((granted) => {
                  if (granted) {
                    eventAddHelper("accepted");
                  }
                });
              }}
            >
              <BlurViewAdapted outerContainerClassName="mr-3 mt-3" innerContainerClassName="flex-row items-center p-1">
                <MaterialIcons
                  color={isExpired.current ? colors.appSecondary : rsvpStatusText[rsvpStatusMapState[targetOccurrenceId]][1]}
                  name={isExpired.current ? "event-busy" : rsvpStatusText[rsvpStatusMapState[targetOccurrenceId]][2] as keyof typeof MaterialIcons.glyphMap}
                  size={25}
                />
                {isExpired.current ?
                  <Text className="text-appSecondary mx-1 font-semibold">Expired</Text> :
                  <Text style={{color: rsvpStatusText[rsvpStatusMapState[targetOccurrenceId]][1]}} className="mx-1 font-semibold">{rsvpStatusText[rsvpStatusMapState[targetOccurrenceId]][0]}</Text>
                }
              </BlurViewAdapted>
            </TouchableOpacity>
          </ContextMenu>
          {gathrPostData.description !== null &&
            <TouchableOpacity
              className="p-2"
              onPress={() => { setIsDescriptionShown(!isDescriptionShown); }}
            >
              <BlurViewAdapted outerContainerClassName="ml-3 mt-3" innerContainerClassName="flex-row items-center p-1">
                <MaterialIcons
                  color={colors.appPrimary}
                  name={isDescriptionShown ? "close" : "keyboard-arrow-down"}
                  size={25}
                />
              </BlurViewAdapted>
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
        {gathrPostData.description !== null &&
          <Text className="text-appPrimary mx-2 mb-4 mt-3">
            {linkIndices.map(({ start, end, highlight }, idx) => {
              const slicedText = gathrPostData.description!.slice(start, end);
              return (
                <Text
                  key={idx}
                  className={highlight ? "text-appForeground" : "text-appPrimary"}
                  onPress={highlight ? () => { openLink(slicedText); } : undefined }
                >
                  {slicedText}
                </Text>
              );
            })}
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
                    GlobalData.orgProps = {
                      filterType: "_interest",
                      filterKey: gathrPostData.tags[idx_],
                      shortName: profileCache.shortName,
                      description: profileCache.bio,
                      pfpUrl: profileCache.profilePicUrl,
                    }
                    router.push(`/${pathname.split("/")[1]}/orgPage`);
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

