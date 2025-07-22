import { View, Text, LayoutAnimation, TouchableOpacity, useWindowDimensions, Pressable } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { Image, ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";
import { Notifier, NotifierComponents } from "react-native-notifier";

import { RsvpStatus, BasePostProps } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { FeedImageOrVideo } from "../dynamicImage";
import Carousel from "../Carousel";
import { addEvent } from "@/utils/api/user";
import { RsvpCache } from "@/utils/cache";
import ContextMenu from "react-native-context-menu-view";
import { aspectRatioFromMediaItem, createEventFromGathrPostData, findEventInCalendar, formatDateLocal, showTutorialMessage } from "@/utils/helpers";
import { deleteEventAsync, Event, openEventInCalendarAsync } from "expo-calendar";
import { GathrPostLoader } from "@/utils/api/feed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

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

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, setZoomImageData, profileCache, gathrPostData, rsvpStatus }) => {

  const { user } = useGlobalContext();

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [rsvpStatusState, setRsvpStatusState] = useState<RsvpStatus>(rsvpStatus);

  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(gathrPostData.mediaUrls.length).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);
  const { width } = useWindowDimensions();
  const feedMediaWidth = width - 16;
  const carouselContainerRef = useRef<View | null>(null);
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
  }, []);

  const configureAnimation = useMemo(() => {
    return () => {
      LayoutAnimation.configureNext({
        duration: 200,
        update: {
          type: LayoutAnimation.Types.easeOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });
    };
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
    const isSuccess = await addEvent(gathrPostData.docId, newRsvpStatus);
    if (isSuccess) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Notifier.showNotification({
        title: "Success!",
        description: oldRsvpStatus === "notInvited" ? `${gathrPostData.title} was added to your calendar.` : "Your response was updated.",
        Component: NotifierComponents.Notification,
        componentProps: {
          titleStyle: {
            color: colors.appPrimary
          },
          descriptionStyle: {
            color: colors.appSecondary,
          },
          containerStyle: {
            backgroundColor: colors.appBackground2,
            shadowColor: colors.appSecondary
          },
        },
        onPress: async () => {
          if (newRsvpStatus === "declined") return;
          const evt = await findEventInCalendar(gathrPostData);
          if (evt === null) return;
          openEventInCalendarAsync({ id: evt.id });
        },
        duration: 7000
      });
      setTimeout(() => {
        showTutorialMessage("firstCalendarAdd", `Interested in ${profileCache.fullName}? Click on their logo in the top-left to join them and get notified when they post!`);
      }, 1000);
    } else { // fallback if failed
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
      <View className="mx-2 overflow-hidden z-10 relative">
        <Pressable onPress={() => {
          if (zoomIdx !== null || imgSourcesRef.current.length === 0) return;
          if (carouselIdx === undefined) return;
          if (imgSourcesRef.current[carouselIdx] === null) return;
          carouselContainerRef.current?.measure((_, __, ___, height, pageX, pageY) => {
            let imgTopOffset = 0
            if (imgSourcesRef.current.length > 0) {
              const [_, aspectRatio] = aspectRatioFromMediaItem(gathrPostData.mediaUrls[carouselIdx]);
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
        }}>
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
        <TouchableOpacity
          className="absolute top-0 left-0 flex-row ml-1 mt-1 items-center self-start rounded-full p-1 bg-appBackground2/40"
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
          <Image className="rounded-full" style={{ width: 30, height: 30 }} source={{ uri: profileCache.profilePicUrl }} />
          {/* <Text className="text-appPrimary font-bold mx-1">{profileCache.shortName}</Text> */}
        </TouchableOpacity>
        <View className="absolute bottom-0 flex-row justify-between w-full">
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
            onPress={(e) => { eventAddHelper(
              (["accepted", "tentative", "declined"] as RsvpStatus[])[e.nativeEvent.index]
            )}}
          >
            <TouchableOpacity
              className="p-2"
              disabled={rsvpStatusState !== "notInvited" || isExpired.current}
              onPress={() => { eventAddHelper("accepted"); }}
            >
              <View className="rounded-full p-1 mr-3 mt-3 flex-row items-center bg-appBackground2/40">
                <MaterialIcons
                  color={isExpired.current ? colors.appSecondary : rsvpStatusText[rsvpStatusState][1]}
                  name={isExpired.current ? "event-busy" : rsvpStatusText[rsvpStatusState][2] as any}
                  size={25}
                />
                {isExpired.current ?
                  <Text className="text-appSecondary mx-1 font-semibold">Expired</Text> :
                  <Text style={{color: rsvpStatusText[rsvpStatusState][1]}} className="mx-1 font-semibold">{rsvpStatusText[rsvpStatusState][0]}</Text>
                }
              </View>
            </TouchableOpacity>
          </ContextMenu>
          {gathrPostData.description !== null &&
            <TouchableOpacity
              className="p-2"
              onPress={() => {
                configureAnimation();
                setIsDescriptionShown(!isDescriptionShown);
              }}>
              <View className="p-1 ml-3 mt-3 rounded-full bg-appBackground2/40">
                <MaterialIcons
                  color={colors.appPrimary}
                  name={isDescriptionShown ? "close" : "keyboard-arrow-down"}
                  size={25}
                />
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
        <View className="bg-appBackground2 rounded-b-md mx-2 relative pt-2">
          <Text className="text-appSecondary mx-2 mt-4">{formatDateLocal(gathrPostData.startDate)}</Text>
          {/* <View className="flex-row mb-2 mx-2 items-end">
            <Icon
              color={colors.appSecondary}
              name="pin-drop"
              size={18}
              type="material"
            />
            <Text className="text-appSecondary ml-2">{location}</Text>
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
        </View>
      }
    </View>
  )
}

export default BasePost;

