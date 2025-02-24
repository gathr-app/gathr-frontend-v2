import { useIsFocused } from "@react-navigation/native";
import { Icon } from "@rneui/themed";
import { AttendeeStatus, deleteEventAsync, Event, getAttendeesForEventAsync, getCalendarPermissionsAsync, getDefaultCalendarAsync, getEventsAsync, openEventInCalendarAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, LayoutAnimation, Linking, Platform, RefreshControl, Text, TouchableOpacity, View, ViewToken } from "react-native";
import Animated, {
  LinearTransition,
} from "react-native-reanimated";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Spinner } from "@/components/progress";
import { UpcomingEventPostLoader } from "@/utils/api/feed";
import { AttendanceCache } from "@/utils/cache";
import { backgroundToActiveOrUnknown, createEventFromGathrPostData, findEventInCalendar, formatDateRangeLocal } from "@/utils/helpers";
import { AttendanceStatus, BasePostExternalProps, ExtendedPermissionStatus } from "@/utils/interfaces";
import { useGlobalContext } from "../_layout";
import { addEvent } from "@/utils/api/user";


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

  const checkPermissionsAndProceed = async () => {
    let permissionResponse = await getCalendarPermissionsAsync();
    if (permissionResponse.status === PermissionStatus.UNDETERMINED) {
      permissionResponse = await requestCalendarPermissionsAsync();
    }
    if (permissionResponse.granted) {
      loadMorePosts();
    } else {
      Alert.alert(
        "Well, that's awkward...",
        "Gathr needs access to your calendar to connect you to events and organizations! Please grant access in Settings.",
        [
          { text: "Open Settings", onPress: () => { Linking.openSettings(); }, style: "default" },
          { text: "Cancel", onPress: () => { router.dismissTo("home"); }, style: "cancel" },
        ],
      );
    }
  };

  const acceptOrTentativeEvent = async (index: number, attendanceStatus: AttendanceStatus) => {
    const oldPostProps = UpcomingEventPostLoader.postPropsList;
    const docId = (oldPostProps[index] as BasePostExternalProps).gathrPostData.docId;
    const oldAttendanceStatus = (oldPostProps[index] as BasePostExternalProps).attendanceStatus;
    const newPostProps = [...oldPostProps]; // need to create deep copy or set state fails
    (newPostProps[index] as BasePostExternalProps).attendanceStatus = attendanceStatus;
    UpcomingEventPostLoader.postPropsList = newPostProps; // reassign data in the loader
    AttendanceCache.setAttendanceCacheForEmail(docId, user.email, attendanceStatus); // need to update cached attendance state
    setPostProps(newPostProps); // and then set it to the state
    const isSuccess = await addEvent(docId, attendanceStatus);
    if (!isSuccess) { // fallback if failed
      UpcomingEventPostLoader.postPropsList = oldPostProps; // reassign data in the loader
      AttendanceCache.setAttendanceCacheForEmail(docId, user.email, oldAttendanceStatus); // need to update cached attendance state
      setPostProps(oldPostProps); // and then set it to the state
    }
  };

  // on open app from background state, re-check permissions in case changed
  // also, re-check permissions on focus from another tab
  useEffect(() => {
    if (isFocused && backgroundToActiveOrUnknown(appStates)) {
      checkPermissionsAndProceed();
    }
  }, [isFocused, appStates]);

  useEffect(() => {
    // if the user changes rsvp in home tab it needs to be reflected here
    if (!isFocused || UpcomingEventPostLoader.postPropsList.length === 0) return;
    UpcomingEventPostLoader.propagateAttendanceCache().then(() => {
      setPostProps(UpcomingEventPostLoader.postPropsList);
    });
  }, [isFocused]);

  return (
    <View className="bg-appBackground flex-1">{/* Header */}
      <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center h-12 px-4 w-screen">
          <Text className="text-appPrimary text-3xl font-bold mr-auto">My Events</Text>
        </View>
      </FixedSafeAreaView>{/* Calendar */}
      <Animated.FlatList
        itemLayoutAnimation={LinearTransition}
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
            <View>
              <Text className="text-appSecondary font-bold mt-2 mb-4">{item}</Text>
            </View> :
            <View className={`overflow-hidden ${item.attendanceStatus === "declined" ? "h-0" : "h-auto"}`}>
              <View className="flex-row">
                <Image
                  className="rounded-full mr-2 mt-2"
                  source={item.profileCache.profilePicUrl}
                  style={{ width: 35, height: 35 }}
                />
                <View className="flex-1">
                  <TouchableOpacity onPress={async () => {
                    if (now.current.getTime() > item.gathrPostData.startDate) {
                      Alert.alert(
                        "",
                        "This event has expired.",
                        [{ text: "Got It", style: "cancel" }],
                        { cancelable: true },
                      );
                      return;
                    }
                    const evt = await findEventInCalendar(item.gathrPostData);
                    if (evt === null) return;
                    await openEventInCalendarAsync({ id: evt.id });
                  }}>
                    <View className="flex-row justify-between items-baseline mb-[-2]">
                      <Text className="text-appPrimary text-lg font-semibold">{`${item.profileCache.name} - ${item.gathrPostData.title}`}</Text>
                      <Icon
                        className="mr-2"
                        color={colors.appPrimary}
                        name="arrow-forward-ios"
                        size={20}
                        type="material"
                      />
                    </View>
                    <Text className="text-appSecondary italic font-light">{item.gathrPostData.location}</Text>
                    <Text className="text-appSecondary font-light mb-2">{formatDateRangeLocal(item.gathrPostData.startDate, item.gathrPostData.endDate)}</Text>
                  </TouchableOpacity>
                  <View className="flex-row gap-2 mb-4 h-7">{/* Allow user to change their RSVP status */}
                    {attendanceStatuses.map(([attendanceStatus, attendanceButtonText], idx) =>
                      <TouchableOpacity disabled={now.current.getTime() > item.gathrPostData.startDate} key={idx} className={`my-auto ${attendanceStatus === item.attendanceStatus ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${now.current.getTime() > item.gathrPostData.startDate ? "opacity-50" : ""}`} onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        if (attendanceStatus === "declined") {
                          acceptOrTentativeEvent(index, attendanceStatus);
                        } else {
                          acceptOrTentativeEvent(index, attendanceStatus);
                        }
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