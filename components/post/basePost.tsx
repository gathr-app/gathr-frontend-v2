import { View, Text, LayoutAnimation, TouchableOpacity, useWindowDimensions, Pressable } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@rneui/themed";
import { usePathname, useRouter } from "expo-router";
import { Image, ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";
import { Notifier, NotifierComponents } from "react-native-notifier";

import { AttendanceStatus, BasePostProps } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import DynamicImage from "../dynamicImage";
import Carousel from "../Carousel";
import { addEvent } from "@/utils/api/user";
import { AttendanceCache } from "@/utils/cache";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ContextMenu from "react-native-context-menu-view";
import { useIsFocused } from "@react-navigation/native";
import { createEventFromGathrPostData, findEventInCalendar, showTutorialMessage } from "@/utils/helpers";
import { deleteEventAsync, Event, openEventInCalendarAsync } from "expo-calendar";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// [status, display text] mapping
export const attendanceStatusText: Record<AttendanceStatus, [string, string, string]> = {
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

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, setZoomImageData, profileCache, gathrPostData, attendanceStatus }) => {

  const { user } = useGlobalContext();

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [attendanceStatusState, setAttendanceStatusState] = useState<AttendanceStatus>(attendanceStatus);
  const [calendarAddAskEveryTime, setCalendarAddAskEveryTime] = useState(false);

  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(gathrPostData.imageUrls.length).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);
  const { width } = useWindowDimensions();
  const carouselContainerRef = useRef<View | null>(null);
  const imgSourcesRef = useRef<ImageSource[]>([]);
  const router = useRouter();
  const isExpired = useRef(new Date().getTime() > gathrPostData.endDate);
  const isFocused = useIsFocused();
  const pathname = usePathname();
  
  useEffect(() => {
    Promise.all(gathrPostData.imageUrls.map(async (imgUrl) => await Image.loadAsync(imgUrl))).then((imgSources) => { imgSourcesRef.current = imgSources; })
  }, []);

  useEffect(() => {
    AsyncStorage.getItem("pref_calendarAddAskEveryTime", (_, calendarAddAskEveryTime_) => {
      setCalendarAddAskEveryTime(calendarAddAskEveryTime_ === "true");
    });
  }, [isFocused]);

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

  useEffect(() => { // when postloader propagates attendance cache change, need to reflect
    setAttendanceStatusState(attendanceStatus)
  }, [attendanceStatus]);

  const eventAddHelper = async (newAttendanceStatus: AttendanceStatus) => {
    if (isExpired.current) return;
    const oldAttendanceStatus = attendanceStatusState;
    if (oldAttendanceStatus === newAttendanceStatus) return;
    setAttendanceStatusState(newAttendanceStatus);
    AttendanceCache.setAttendanceCacheForEmail(gathrPostData.docId, user.email, newAttendanceStatus);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    let createdEvtId: string | null = null;
    let deletedEvt: Event | null = null;
    if ((newAttendanceStatus === "accepted" || newAttendanceStatus === "tentative") && (oldAttendanceStatus === "notInvited" || oldAttendanceStatus === "declined")) {
      createdEvtId = await createEventFromGathrPostData(gathrPostData);
    } else if (newAttendanceStatus === "declined") {
      deletedEvt = await findEventInCalendar(gathrPostData);
      if (deletedEvt === null) return;
      await deleteEventAsync(deletedEvt.id);
    } else if ((newAttendanceStatus === "accepted" || newAttendanceStatus === "tentative") && (oldAttendanceStatus === "notResponded")) {
      // This is a fail-safe, as rsvp pending events should already be on the calendar.
      // But Apple says that background tasks are "not guaranteed to be delivered"
      // so there is a chance the calendar notif never arrives due to low battery, etc
      // Ideally, this block is never executed
      const ideallyFoundEvt = await findEventInCalendar(gathrPostData);
      if (ideallyFoundEvt === null) {
        await createEventFromGathrPostData(gathrPostData);
      }
    }
    const isSuccess = await addEvent(gathrPostData.docId, newAttendanceStatus);
    if (isSuccess) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Notifier.showNotification({
        title: "Success!",
        description: oldAttendanceStatus === "notInvited" ? `${gathrPostData.title} was added to your calendar.` : "Your response was updated.",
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
          if (newAttendanceStatus === "declined") return;
          const evt = await findEventInCalendar(gathrPostData);
          if (evt === null) return;
          openEventInCalendarAsync({ id: evt.id });
        },
        duration: 7000
      });
      showTutorialMessage("firstCalendarAdd", "You can change your RSVP status to let the organizer know your intent on attending. Use the Calendar Tab to manage your events.");
    } else { // fallback if failed
      AttendanceCache.setAttendanceCacheForEmail(gathrPostData.docId, user.email, oldAttendanceStatus);
      setAttendanceStatusState(oldAttendanceStatus);
      if (createdEvtId !== null) {
        await deleteEventAsync(createdEvtId);
      } else if (deletedEvt !== null) {
        await createEventFromGathrPostData(gathrPostData);
      }
    }
  };

  return (
    <View className="mb-12">
      <View className="mx-2 overflow-hidden">
        <Pressable onPress={() => {
          if (zoomIdx !== null || imgSourcesRef.current.length === 0) return;
          if (carouselIdx === undefined) return;
          carouselContainerRef.current?.measure((_, __, ___, _____, pageX, pageY) => {
            setZoomImageData({
              idx: idx,
              startX: pageX,
              startY: pageY,
              size: width - 16,
              imageSource: imgSourcesRef.current[carouselIdx],
            });
          });
        }}>
          <View ref={carouselContainerRef}>
            <Carousel carouselIdx={carouselIdx} setCarouselIdx={setCarouselIdx}>
              {gathrPostData.imageUrls.map((url, idx) => (
                <DynamicImage key={idx} imgSource={url} width={width - 16} />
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
                filterKey: gathrPostData.igUserId,
                username: profileCache.username,
                description: profileCache.bio,
                pfpUrl: encodeURI(profileCache.profilePicUrl),
                memberCount: profileCache.memberCount,
              }
            });
          }}
        >
          <Image className="rounded-full" style={{ width: 30, height: 30 }} source={{ uri: profileCache.profilePicUrl }} />
          {/* <Text className="text-appPrimary font-bold mx-1">{profileCache.username}</Text> */}
        </TouchableOpacity>
        <View className="absolute bottom-0 flex-row items-baseline justify-between w-full">
          <ContextMenu
            disabled={!calendarAddAskEveryTime && attendanceStatusState === "notInvited" || isExpired.current}
            dropdownMenuMode
            className=""
            actions={attendanceStatusState === "notInvited" ? [
              {title: "Attending"},
              {title: "Maybe"},
            ] : [
              {title: "Attending"},
              {title: "Maybe"},
              {title: "Not Attending"},
            ]}
            onPress={(e) => { eventAddHelper(
              (["accepted", "tentative", "declined"] as AttendanceStatus[])[e.nativeEvent.index]
            )}}
          >
            <TouchableOpacity
              className="p-2"
              disabled={calendarAddAskEveryTime || attendanceStatusState !== "notInvited" || isExpired.current} // negation of context menu disable
              onPress={() => { eventAddHelper("accepted"); }}
            >
              <View className="rounded-full p-2 mr-3 mt-3 flex-row items-center bg-appBackground2/40">
                <Icon
                  color={isExpired.current ? colors.appSecondary : attendanceStatusText[attendanceStatusState][1]}
                  name={isExpired.current ? "event-busy" : attendanceStatusText[attendanceStatusState][2]}
                  size={25}
                  type="material"
                />
                {isExpired.current ?
                  <Text className="text-appSecondary mx-1 font-semibold">Expired</Text> :
                  <Text style={{color: attendanceStatusText[attendanceStatusState][1]}} className="mx-1 font-semibold">{attendanceStatusText[attendanceStatusState][0]}</Text>
                }
              </View>
            </TouchableOpacity>
          </ContextMenu>
          {carouselSelectionIndication.length > 1 &&
            <View className="items-center justify-center flex-row gap-[2]">
              {carouselSelectionIndication.map((isSelected, idx) =>
                <Icon
                  key={idx}
                  color={colors.appPrimary}
                  name={isSelected ? "radio-button-checked" : "radio-button-unchecked"}
                  size={isSelected ? 10 : 8}
                  type="material"
                />
              )}
            </View>
          }
          {gathrPostData.description !== null &&
            <TouchableOpacity
              className="p-2"
              onPress={() => {
                configureAnimation();
                setIsDescriptionShown(!isDescriptionShown);
              }}>
              <View className="p-2 ml-3 mt-3 rounded-full bg-appBackground2/40">
                <Icon
                  color={colors.appPrimary}
                  name={isDescriptionShown ? "close" : "more-horiz"}
                  size={25}
                  type="material"
                />
              </View>
            </TouchableOpacity>
          }
        </View>
      </View>
      {isDescriptionShown &&
        <View className="bg-appBackground2 rounded-md mx-2 relative pt-2 -mt-2 z-[-1]">
          {/* <View className="flex-row mb-1 mx-2 items-end">
            <Icon
              color={colors.appSecondary}
              name="calendar-today"
              size={18}
              type="material"
            />
            <Text className="text-appSecondary ml-2">{formatDateRangeLocal(startDate, endDate)}</Text>
          </View>
          <View className="flex-row mb-2 mx-2 items-end">
            <Icon
              color={colors.appSecondary}
              name="pin-drop"
              size={18}
              type="material"
            />
            <Text className="text-appSecondary ml-2">{location}</Text>
          </View> */}
          {gathrPostData.description &&
            <Text className="text-appPrimary mx-2 mb-4 mt-4">
              {gathrPostData.description}
            </Text>
          }
          {/* <View className="flex-row flex-wrap mx-2 mb-2">
            {
              tags.map((tag, idx) =>
                <TouchableOpacity
                  key={idx}
                  className="rounded-full bg-appForeground/70 p-1 m-[2]"
                  onPress={() => {
                    router.push({
                      pathname: `/${pathname.split("/")[1]}/orgPage`,
                      params: {
                        filterType: "_interest",
                        filterKey: tags[idx],
                        username: profileCache.username,
                        description: profileCache.bio,
                        pfpUrl: encodeURI(profileCache.profilePicUrl),
                      }
                    });
                  }}
                >
                  <Text className="text-appPrimary font-light">{tag}</Text>
                </TouchableOpacity>
              )
            }
          </View> */}
        </View>
      }
    </View>
  )
}

export default BasePost;

