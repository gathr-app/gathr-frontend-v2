import { View, Text, AppState, AppStateStatus, TouchableOpacity, Animated, Easing, useWindowDimensions, Pressable, FlatList, ViewToken, LayoutAnimation, Platform, Alert, RefreshControl } from "react-native"
import React, { useCallback, useEffect, useRef, useState, createRef, useMemo } from "react";
import { getCalendarPermissionsAsync, PermissionStatus, requestCalendarPermissionsAsync, getEventsAsync, openEventInCalendarAsync, getAttendeesForEventAsync, AttendeeStatus } from "expo-calendar";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { Icon } from "@rneui/themed";
import { Image } from "expo-image";

import { CalendarLocalLoader, findEventFromAzure } from "@/utils/calendar";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import Drawer from "@/components/drawer";
import { attendanceStatusFromAttendanceItem, backgroundToActiveOrUnknown, formatDateRangeLocal, handleError } from "@/utils/helpers";
import { AttendanceStatus, BasePostExternalProps, ExtendedPermissionStatus, RemoteEventItem } from "@/utils/interfaces";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { rsvpEvent } from "@/utils/api/user";
import { AttendanceCache } from "@/utils/cache";
import { UpcomingEventPostLoader } from "@/utils/api/feed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// [status, display text] mapping
const attendanceStatuses: [AttendanceStatus, string][] = [
  ["accepted", "Going"],
  ["declined", "Not Going"],
  ["tentative", "Maybe"],
];

// interface to determine the dimensions and position of expanding view that appears when calendar item clicked
interface Layout { width: number; height: number; x: number; y: number; color: string, evtId: string }

const Calendar = () => {

  const router = useRouter();
  // when user comes to calendar tab from another tab, need to check calendar permissions
  const isFocused = useIsFocused();
  const { user, appStates } = useGlobalContext();
  const now = useRef(new Date());

  const [postProps, setPostProps] = useState<(string | BasePostExternalProps)[] | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadMoreIfLastItemInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<(string | BasePostExternalProps)>[] }) => {
    // same concept as feed loader, load more events when last one visible on REMOTE calendar items
    if (viewableItems.length === 0 || UpcomingEventPostLoader.postPropsList.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === UpcomingEventPostLoader.postPropsList.length - 1) loadMorePosts();
  }, []);

  const loadMorePosts = async () => {
    // load more events from azure, pagination handled internally
    await UpcomingEventPostLoader.getPosts();
    setPostProps(UpcomingEventPostLoader.postPropsList);
  };

  // getCalendarPermissionAsync is defined by expo and returns:
  // "undetermined": Not asked for calendar permissions yet (only one chance)
  // "denied"
  // "granted"
  // getExtendedPermissionsAsync is custom defined and adds one more permission to this:
  // "full": This means that not only is the permission granted by the device,
  // but also the university exchange account is detected, which means we are good to proceed to calendar view
  // Returns [ExtendedPermissionStatus, boolean]
  // where the boolean indicates whether ANY exchange account is found
  // that is used to display a hint like "We found an exchange account, but it doesn't appear to be the university one"
  const checkPermissionsAndProceed = async () => {
    let tempPermission: ExtendedPermissionStatus;
    const isUndetermined = (await getCalendarPermissionsAsync()).status === PermissionStatus.UNDETERMINED;
    if (isUndetermined) {
      await requestCalendarPermissionsAsync();
    }
    [tempPermission] = await CalendarLocalLoader.getExtendedPermissionsAsync(); // disregard the boolean here
    if (tempPermission !== "full") {
      router.push("calendarReconnectHelp"); // not allowed to use view since permission not "full"
      return;
    }
    loadMorePosts();
  };

  const rsvpEventHelper = (eventId: string, index: number, iCalUid: string, attendanceStatus: AttendanceStatus) => {
    rsvpEvent(eventId, iCalUid, user.azureAccessToken!, attendanceStatus);
    const newPostProps = [...UpcomingEventPostLoader.postPropsList]; // need to create deep copy or set state fails
    (newPostProps[index] as BasePostExternalProps).attendanceStatus = attendanceStatus;
    UpcomingEventPostLoader.postPropsList = newPostProps; // reassign data in the loader
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    AttendanceCache.setAttendanceCacheForEmail(iCalUid, user.email, attendanceStatus); // need to update cached attendance state
    setPostProps(newPostProps); // and then set it to the state
  };

  // on open app from background state, re-check permissions in case changed
  // also, re-check permissions on focus from another tab
  useEffect(() => {
    if (isFocused && backgroundToActiveOrUnknown(appStates)) {
      checkPermissionsAndProceed();
    }
  }, [isFocused, appStates]);


  return (
    <View className="bg-appBackground flex-1">{/* Header */}
      <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center h-12 px-4 w-screen">
          <Text className="text-appPrimary text-3xl font-bold mr-auto">My Events</Text>
        </View>
      </FixedSafeAreaView>{/* Calendar */}
      <FlatList
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              UpcomingEventPostLoader.reset();
              setIsRefreshing(true);
              setPostProps(null);
              loadMorePosts().then(() => {
                setIsRefreshing(false);
              });
            }}
          />
        }
        className="pt-2 px-3"
        showsVerticalScrollIndicator={false}
        data={postProps ?? []}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item, index }) =>
          typeof item === "string" ?
            <Text className="text-appSecondary font-bold mt-2 mb-4">{item}</Text> :
            <View>
              <View className="flex-row">
                <Image
                  className="rounded-full mr-2 mt-2"
                  source={item.profileCache.profilePicUrl}
                  style={{ width: 35, height: 35 }}
                />
                <View className="flex-1">
                  <TouchableOpacity onPress={async () => {
                    if (now.current > item.startDate) {
                      Alert.alert(
                        "",
                        "This event has expired.",
                        [{ text: "Got It", style: "cancel" }],
                        { cancelable: true },
                      );
                      return;
                    }
                    let foundEvents = await getEventsAsync(CalendarLocalLoader.uniCalendarIds, item.startDate, item.endDate);
                    foundEvents = foundEvents.filter((evt) => evt.title === item.title && evt.location === item.location);
                    if (foundEvents.length === 0) return;
                    const dialogResult = await openEventInCalendarAsync({ id: foundEvents[0].id });
                    if (Platform.OS === "ios" && dialogResult.action === "responded") {
                      const attendees = await getAttendeesForEventAsync(foundEvents[0].id);
                      const userAttendee = attendees.find((attendee) => attendee.isCurrentUser);
                      if (!userAttendee) return;
                      const newAttendanceStatus: AttendanceStatus | null = (
                        userAttendee.status === AttendeeStatus.ACCEPTED ? "accepted" :
                          userAttendee.status === AttendeeStatus.DECLINED ? "declined" :
                            userAttendee.status === AttendeeStatus.TENTATIVE ? "tentative" : null
                      );
                      if (newAttendanceStatus === null) return;
                      rsvpEventHelper("__bypass__", index, item.iCalUid, newAttendanceStatus);
                    }
                  }}>
                    <View className="flex-row justify-between items-baseline mb-[-2]">
                      <Text className="text-appPrimary text-lg font-semibold">{`${item.profileCache.name} - ${item.title}`}</Text>
                      <Icon
                        className="mr-2"
                        color={colors.appPrimary}
                        name="arrow-forward-ios"
                        size={20}
                        type="material"
                      />
                    </View>
                    <Text className="text-appSecondary italic font-light">{item.location}</Text>
                    <Text className="text-appSecondary font-light mb-2">{formatDateRangeLocal(item.startDate, item.endDate)}</Text>
                  </TouchableOpacity>
                  <View className="flex-row gap-2 mb-4 h-7">{/* Allow user to change their RSVP status */}
                    {attendanceStatuses.map(([attendanceStatus, attendanceButtonText], idx) =>
                      <TouchableOpacity disabled={now.current > item.startDate} key={idx} className={`my-auto ${attendanceStatus === item.attendanceStatus ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${now.current > item.startDate ? "opacity-50" : ""}`} onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        findEventFromAzure(user.azureAccessToken!, item.startDate, item.endDate, item.iCalUid).then((eventId) => {
                          if (eventId === null) return;
                          rsvpEventHelper(eventId, index, item.iCalUid, attendanceStatus);
                        });
                      }}>
                        <Text className={attendanceStatus === item.attendanceStatus ? "text-appPrimary" : "text-appForeground"}>{attendanceButtonText}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
              <View className="h-[1] bg-appSecondary/20 mb-2" />
            </View>
        }
        ListEmptyComponent={
          postProps?.length === 0 ?
            <Text className="text-appPrimary italic font-light mx-auto my-8">No upcoming events</Text> :
            !isRefreshing ?
              <View className="mt-6">
                <Spinner />
              </View> :
              undefined
        }
        onViewableItemsChanged={loadMoreIfLastItemInView}
      />
    </View>
  )
}

export default Calendar;