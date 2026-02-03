import { useIsFocused } from "@react-navigation/native";
import { MaterialIcons } from "@expo/vector-icons";
import { openEventInCalendarAsync } from "expo-calendar";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { RefreshControl, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  LinearTransition,
} from "react-native-reanimated";

import { useGlobalContext } from "@/app/_layout";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Spinner } from "@/components/progress";
import { UpcomingEventPostLoader } from "@/utils/api/feed";
import { addEvent } from "@/utils/api/user";
import { ProfileCache, RsvpCache } from "@/utils/cache";
import { createCalendarEventIfNotExists, deleteCalendarEventIfExists, findCalendarEvent, formatDateRangeLocal } from "@/utils/helpers";
import { RsvpStatus, CalendarPageItem } from "@/utils/interfaces";
import { GlobalData } from "@/utils/globalData";
import { tutorialOverlayRef } from "@/components/tutorialOverlay";
import AsyncStorage from "@react-native-async-storage/async-storage";
import colors from "@/colors";

// [status, display text] mapping
const rsvpStatuses: [RsvpStatus, string][] = [
  ["accepted", "Attending"],
  ["tentative", "Maybe"],
  ["declined", "Not Attending"],
];

const Calendar = () => {

  const router = useRouter();
  // when user comes to calendar tab from another tab, need to check calendar permissions
  const isFocused = useIsFocused();
  const now = useRef(new Date());

  const [calendarPageItems, setCalendarPageItems] = useState<(string | CalendarPageItem)[] | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadMorePosts = async () => {
    await UpcomingEventPostLoader.getPosts();
    setCalendarPageItems(UpcomingEventPostLoader.calendarPageItems);
  };

  const acceptOrTentativeOrDeclineEvent = async (index: number, rsvpStatus: RsvpStatus) => {
    const oldCalendarItems = UpcomingEventPostLoader.calendarPageItems;
    const oldItem = oldCalendarItems[index] as CalendarPageItem;
    const docId = oldItem.on;
    const oldRsvpStatus = oldItem.status;
    const newCalendarItems = [...oldCalendarItems];
    const newItem = newCalendarItems[index] as CalendarPageItem;
    newItem.status = rsvpStatus;
    UpcomingEventPostLoader.calendarPageItems = newCalendarItems; // reassign data in the loader
    RsvpCache.setRsvpCacheForSelf(docId, newItem.occurrenceId, newItem.startDate, rsvpStatus); // need to update cached rsvp state
    setCalendarPageItems(newCalendarItems); // and then set it to the state
    const isSuccess = await addEvent(docId, newItem.occurrenceId, rsvpStatus);
    if (!isSuccess) { // fallback if failed
      UpcomingEventPostLoader.calendarPageItems = oldCalendarItems; // reassign data in the loader
      RsvpCache.setRsvpCacheForSelf(docId, newItem.occurrenceId, newItem.startDate, oldRsvpStatus); // need to update cached rsvp state
      setCalendarPageItems(oldCalendarItems); // and then set it to the state
    } else { // after api call success safely add/delete event if needed
      const { on: docId, startDate, post } = newItem;
      const { title, occurrences } = post;
      const targetOcc = occurrences.find((o) => o.occurrenceId === newItem.occurrenceId)!;
      const { endDate, location } = targetOcc;
      if (rsvpStatus === "accepted" || rsvpStatus === "tentative") {
        await createCalendarEventIfNotExists({ docId, startDate, endDate, title, location })
      } else if (rsvpStatus === "declined") {
        await deleteCalendarEventIfExists({ startDate, endDate, title, location });
      }
    }
  };

  // on open app from background state, re-check permissions in case changed
  // also, re-check permissions on focus from another tab
  useEffect(() => {
    loadMorePosts();
  }, []);

  useEffect(() => {
    // if the user changes rsvp in home tab it needs to be reflected here
    if (UpcomingEventPostLoader.calendarPageItems.length === 0) return;
    UpcomingEventPostLoader.propagateRsvpCache().then(() => {
      setCalendarPageItems(UpcomingEventPostLoader.calendarPageItems);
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
        contentContainerClassName="flex-grow"
        itemLayoutAnimation={LinearTransition}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              UpcomingEventPostLoader.reset();
              setIsRefreshing(true);
              setCalendarPageItems(null);
              loadMorePosts().then(() => {
                setIsRefreshing(false);
              });
            }}
          />
        }
        className="pt-2 px-3"
        showsVerticalScrollIndicator={false}
        data={calendarPageItems ?? []}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item, index }) => {
          if (typeof item === "string") {
            return (
              <View>
                <Text className="text-appSecondary font-bold mt-2 mb-4">{item}</Text>
              </View>
            );
          }
          const targetOcc = item.post.occurrences.find((o) => o.occurrenceId === item.occurrenceId)!;
          return (
            <View className={`overflow-hidden ${item.status === "declined" ? "h-0" : "h-auto"}`}>{/* TODO: handle multiple rsvps */}
              <View className="flex-row">
                <Image
                  className="rounded-full mr-2 mt-2"
                  source={item.profileCache.profilePicUrl}
                  style={{ width: 35, height: 35 }}
                />
                <View className="flex-1">
                  <TouchableOpacity onPress={() => {
                    RsvpCache.getUserRsvpStatusMap(item.on, item.post.occurrences).then((statusMap) => {
                      GlobalData.orgProps = {
                        filterType: "_org",
                        filterKey: item.post.orgId,
                        shortName: item.profileCache.shortName,
                        description: item.profileCache.bio,
                        pfpUrl: item.profileCache.profilePicUrl,
                        memberCount: item.profileCache.memberCount,
                        injectedPost: {
                          gathrPostData: item.post,
                          rsvpStatusMap: statusMap,
                          profileCache: item.profileCache,
                        },
                      };
                      router.push("/calendar/orgPage");
                    });
                  }}>
                    <View className="flex-row items-center">
                      <View className="mr-auto flex-1">
                        <Text className="text-appPrimary text-lg font-semibold text-wrap">{item.post.title}</Text>
                      </View>
                      <TouchableOpacity className="flex-row pr-2 pl-1 py-1" onPress={async () => {
                        const evt = await findCalendarEvent(item.startDate, targetOcc.endDate, item.post.title, targetOcc.location);
                        if (evt === null) return;
                        const { action } = await openEventInCalendarAsync({ id: evt.id });
                        if (action === "deleted" && now.current.getTime() < item.startDate) {
                          acceptOrTentativeOrDeclineEvent(index, "declined");
                        }
                      }}>
                        <MaterialIcons
                          onLayout={async (e) => {
                            if (index !== 1) return; // index 0 is the month display, 1 is the first calendar item
                            const target = e.currentTarget;
                            const shownTutorial = await AsyncStorage.getItem("tut_firstCalendarLoad");
                            if (shownTutorial === "1") return;
                            await AsyncStorage.setItem("tut_firstCalendarLoad", "1");
                            target.measure((_, __, w, h, px, py) => {
                              tutorialOverlayRef.current?.show([
                                {
                                  ovalX: px,
                                  ovalY: py,
                                  ovalWidth: w,
                                  ovalHeight: h,
                                  text: "Customize your event reminders using the Calendar Icon",
                                  textY: py + 30,
                                }
                              ]);
                            });
                          }}
                          color={colors.appPrimary}
                          name="calendar-month"
                          size={25}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text className="text-appSecondary italic font-light">{targetOcc.location}</Text>
                    <Text className="text-appSecondary font-light mb-2">{formatDateRangeLocal(item.startDate, targetOcc.endDate)}</Text>
                  </TouchableOpacity>
                  <View className="flex-row gap-2 mb-4 h-7">{/* Allow user to change their RSVP status */}
                    {rsvpStatuses.map(([rsvpStatus, rsvpButtonText], idx) =>
                      <TouchableOpacity disabled={now.current.getTime() > item.startDate} key={idx} className={`my-auto ${rsvpStatus === item.status ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${now.current.getTime() > item.startDate ? "opacity-50" : ""}`} onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        acceptOrTentativeOrDeclineEvent(index, rsvpStatus);
                      }}>{/* TODO: handle multiple rsvps */}
                        <Text className={rsvpStatus === item.status ? "text-appPrimary" : "text-appForeground"}>{rsvpButtonText}</Text>{/* TODO: handle multiple rsvps */}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
              <View className="h-[1] bg-appSecondary/20 mb-2" />
            </View>
          );
        }}
        ListEmptyComponent={
          calendarPageItems?.length === 0 ?
            <Text className="text-appPrimary italic font-light mx-auto my-8">No upcoming events</Text> :
            !isRefreshing ?
              <View className="mt-6">
                <Spinner />
              </View> :
              undefined
        }
        onEndReached={() => {
          if (calendarPageItems !== null) {
            loadMorePosts();
          }
        }}
        onEndReachedThreshold={0.5}
      />
    </View>
  )
}

export default Calendar;