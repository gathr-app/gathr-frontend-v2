import { View, Text, LayoutAnimation, TouchableOpacity, useWindowDimensions, Pressable, Linking, Alert } from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@rneui/themed";
import { useRouter } from "expo-router";
import { Image, ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";

import { AttendanceStatus, BasePostProps, OrgProps } from "@/utils/interfaces";
import { sendInviteEmail } from "@/utils/api/azure";
import { useGlobalContext } from "@/app/_layout";
import DynamicImage from "../dynamicImage";
import Carousel from "../Carousel";
import { addEvent, rsvpEvent } from "@/utils/api/user";
import { AttendanceCache } from "@/utils/cache";
import { findEventFromAzure } from "@/utils/calendar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ContextMenu from "react-native-context-menu-view";
import { useIsFocused } from "@react-navigation/native";
import { showTutorialMessage } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// [status, display text] mapping
export const attendanceStatusText: Record<AttendanceStatus, [string, string, string]> = {
  accepted: [
    "Going",
    colors.appPrimary,
    "event-available"
  ],
  declined: [
    "Not Going",
    colors.appDanger,
    "event-busy",
  ],
  tentative: [
    "Going Tentatively",
    colors.appPrimary,
    "today"
  ],
  notInvited: [
    "Response Required",
    colors.appPrimary,
    "error"
  ],
  notResponded: [
    "Add Event",
    colors.appPrimary,
    "calendar-month"
  ],
};

const BasePost: React.FC<BasePostProps> = ({ idx, zoomIdx, setZoomImageData, title, imageUrls, description, profileCache, userId, startDate, endDate, location, iCalUid, iCalSequence, attendanceStatus }) => {

  const { user } = useGlobalContext();

  const [isDescriptionShown, setIsDescriptionShown] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [attendanceStatusState, setAttendanceStatusState] = useState<AttendanceStatus>(attendanceStatus);
  const [calendarAddAskEveryTime, setCalendarAddAskEveryTime] = useState(false);

  const carouselSelectionIndication = useMemo(() => {
    const selection = Array(imageUrls.length).fill(false) as boolean[];
    selection[carouselIdx] = true;
    return selection;
  }, [carouselIdx]);
  const { width } = useWindowDimensions();
  const carouselContainerRef = useRef<View | null>(null);
  const imgSourcesRef = useRef<ImageSource[]>([]);
  const router = useRouter();
  const isExpired = useRef(new Date() > endDate);
  const isFocused = useIsFocused();
  
  useEffect(() => {
    Promise.all(imageUrls.map(async (imgUrl) => await Image.loadAsync(imgUrl))).then((imgSources) => { imgSourcesRef.current = imgSources; })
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

  const eventAddHelper = (newAttendanceStatus: AttendanceStatus) => {
    if (isExpired.current || newAttendanceStatus === "notInvited") return;
    const oldAttendanceStatus = attendanceStatusState;
    if (oldAttendanceStatus === newAttendanceStatus) return;
    setAttendanceStatusState(newAttendanceStatus);
    AttendanceCache.setAttendanceCacheForEmail(iCalUid, user.email, newAttendanceStatus);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Promise.all([
      addEvent(iCalUid, user.azureAccessToken!),
      new Promise(async (res) => {
        if (oldAttendanceStatus === "notInvited" || oldAttendanceStatus === "declined") {
          sendInviteEmail("send_yourself", user.azureAccessToken, profileCache.username, userId, title, description, startDate, endDate, location, imageUrls[0], iCalUid, iCalSequence, "", [user.email]);
          await new Promise((res) => setTimeout(res, 3000)); // wait 3 secs so event propagates
        }
        let evtId: string | null = null;
        let attempts = 0;
        while (evtId === null && attempts < 20) { // try 20 times over 200 seconds to retrieve event
          evtId = await findEventFromAzure(user.azureAccessToken!, startDate, endDate, iCalUid);
          await new Promise((res) => setTimeout(res, 1000 * 10));
          attempts++;
        }
        if (!evtId) {
          res(false);
          return;
        }
        const isSuccess = await rsvpEvent(evtId, iCalUid, user.azureAccessToken!, newAttendanceStatus);
        res(isSuccess);
      }),
    ]).then(([s1, s2]) => {
      if (s1 && s2) {
        showTutorialMessage("firstCalendarAdd", "You can change your RSVP status to let the organizer know your intent on attending. You can even RSVP on your device's Calendar App! Head over to Settings to learn more.", undefined, [
          { text: "Cancel", style: "cancel", onPress: () => {
            Alert.alert("", "You can learn more about RSVPs anytime in Settings",
              [{ text: "Got It", style: "cancel" }],
              { cancelable: true }
            );
          }},
          { text: "Learn More", style: "default", onPress: () => {
            router.push("rsvpHelp");
          }}
        ]);
      } else {
        AttendanceCache.setAttendanceCacheForEmail(iCalUid, user.email, oldAttendanceStatus);
        setAttendanceStatusState(oldAttendanceStatus);
      }
    });
  }

  return (
    <View className="mb-8">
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
              {imageUrls.map((url, idx) => (
                <DynamicImage key={idx} imageUri={url} width={width - 16} />
              ))}
            </Carousel>
          </View>
        </Pressable>
        <TouchableOpacity
          className="absolute top-0 left-0 flex-row ml-1 mt-1 items-center self-start rounded-full p-1 bg-appBackground2/20"
          onPress={() => {
            router.push({
              pathname: "home/orgPage",
              params: {
                filterType: "_org",
                filterKey: userId,
                username: profileCache.username,
                description: profileCache.bio,
                pfpUrl: profileCache.profilePicUrl ? encodeURI(profileCache.profilePicUrl) : profileCache.profilePicUrl,
                memberCount: profileCache.memberCount,
              }
            });
          }}
        >
          {profileCache.profilePicUrl !== null &&
            <Image className="rounded-full" style={{ width: 30, height: 30 }} source={{ uri: profileCache.profilePicUrl }} />
          }
          {/* <Text className="text-appPrimary font-bold mx-1">{profileCache.username}</Text> */}
        </TouchableOpacity>
        <ContextMenu
          disabled={!calendarAddAskEveryTime && attendanceStatusState === "notInvited" || isExpired.current}
          dropdownMenuMode
          className="absolute bottom-0 left-0 p-2"
          actions={attendanceStatusState === "notInvited" ? [
            {title: "Going"},
            {title: "Going Tentatively"},
          ] : [
            {title: "Going"},
            {title: "Going Tentatively"},
            {title: "Not Going"},
          ]}
          onPress={(e) => { eventAddHelper(
            (["accepted", "tentative", "declined"] as AttendanceStatus[])[e.nativeEvent.index]
          )}}
        >
          <TouchableOpacity
            disabled={calendarAddAskEveryTime || attendanceStatusState !== "notInvited" || isExpired.current} // negation of context menu disable
            onPress={() => { eventAddHelper("accepted"); }}
          >
            <View className="rounded-full p-2 mr-3 mt-3 flex-row items-center bg-appBackground2/20">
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
          <View className="absolute bottom-0 mb-4 left-0 w-full items-center justify-center flex-row gap-[2]">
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
        {description !== null &&
          <TouchableOpacity
            className="absolute flex-row right-0 bottom-0 p-2"
            onPress={() => {
              configureAnimation();
              setIsDescriptionShown(!isDescriptionShown);
            }}>
            <View className="p-2 ml-3 mt-3 rounded-full bg-appBackground2/20">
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
          {description &&
            <Text className="text-appPrimary mx-2 mb-4 mt-4">
              {description}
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
                      pathname: "home/orgPage",
                      params: {
                        filterType: "_interest",
                        filterKey: tags[idx],
                        username: profileCache.username,
                        description: profileCache.bio,
                        pfpUrl: profileCache.profilePicUrl ? encodeURI(profileCache.profilePicUrl) : profileCache.profilePicUrl,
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

