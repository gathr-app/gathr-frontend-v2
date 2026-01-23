import { useIsFocused } from "@react-navigation/native";
import { MaterialIcons } from "@expo/vector-icons";
import { deleteEventAsync, openEventInCalendarAsync } from "expo-calendar";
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
import { RsvpCache } from "@/utils/cache";
import { createEventFromGathrPostData, findEventInCalendar, formatDateRangeLocal } from "@/utils/helpers";
import { RsvpStatus, BasePostExternalProps } from "@/utils/interfaces";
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

// interface to determine the dimensions and position of expanding view that appears when calendar item clicked
interface Layout { width: number; height: number; x: number; y: number; color: string, evtId: string }

const Calendar = () => {

  const targetOccurrenceId = 0; // TODO: target occurrence

  const router = useRouter();
  // when user comes to calendar tab from another tab, need to check calendar permissions
  const isFocused = useIsFocused();
  const { user } = useGlobalContext();
  const now = useRef(new Date());

  const [postProps, setPostProps] = useState<(string | BasePostExternalProps)[] | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadMorePosts = async () => {
    await UpcomingEventPostLoader.getPosts();
    setPostProps(UpcomingEventPostLoader.postPropsList);
  };

  const acceptOrTentativeOrDeclineEvent = async (index: number, rsvpStatus: RsvpStatus) => {
    const oldPostProps = UpcomingEventPostLoader.postPropsList;
    const oldPost = oldPostProps[index] as BasePostExternalProps;
    const docId = oldPost.gathrPostData.docId;
    const oldRsvpStatus = oldPost.rsvpStatusMap[targetOccurrenceId] ?? "notInvited";
    const newPostProps = [...oldPostProps];
    const newPost = newPostProps[index] as BasePostExternalProps;
    newPost.rsvpStatusMap[targetOccurrenceId] = rsvpStatus;
    UpcomingEventPostLoader.postPropsList = newPostProps; // reassign data in the loader
    RsvpCache.setRsvpCacheForSelf(docId, targetOccurrenceId, newPost.gathrPostData.startDate, rsvpStatus); // need to update cached rsvp state
    setPostProps(newPostProps); // and then set it to the state
    const isSuccess = await addEvent(docId, rsvpStatus);
    if (!isSuccess) { // fallback if failed
      UpcomingEventPostLoader.postPropsList = oldPostProps; // reassign data in the loader
      RsvpCache.setRsvpCacheForSelf(docId, targetOccurrenceId, newPost.gathrPostData.startDate, oldRsvpStatus); // need to update cached rsvp state
      setPostProps(oldPostProps); // and then set it to the state
    } else { // after api call success safely add/delete event if needed (for deletion, this is necessary, but for other 2 cases this is a fail-safe)
      const gathrPostData = oldPost.gathrPostData;
      const evt = await findEventInCalendar(gathrPostData);
      if (evt !== null) {
        if (rsvpStatus === "declined") {
          await deleteEventAsync(evt.id);
        }
      } else {
        if (rsvpStatus === "accepted" || rsvpStatus === "tentative") {
          await createEventFromGathrPostData(gathrPostData);
        }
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
    if (UpcomingEventPostLoader.postPropsList.length === 0) return;
    UpcomingEventPostLoader.propagateRsvpCache().then(() => {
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
        contentContainerClassName="flex-grow"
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
            <View className={`overflow-hidden ${item.rsvpStatusMap[targetOccurrenceId] === "declined" ? "h-0" : "h-auto"}`}>{/* TODO: handle multiple rsvps */}
              <View className="flex-row">
                <Image
                  className="rounded-full mr-2 mt-2"
                  source={item.profileCache.profilePicUrl}
                  style={{ width: 35, height: 35 }}
                />
                <View className="flex-1">
                  <TouchableOpacity onPress={() => {
                    GlobalData.orgProps = {
                      filterType: "_org",
                      filterKey: item.gathrPostData.orgId,
                      shortName: item.profileCache.shortName,
                      description: item.profileCache.bio,
                      pfpUrl: item.profileCache.profilePicUrl,
                      memberCount: item.profileCache.memberCount,
                      injectedPost: item,
                    }
                    router.push("/calendar/orgPage");
                  }}>
                    <View className="flex-row items-center">
                      <View className="mr-auto flex-1">
                        <Text className="text-appPrimary text-lg font-semibold text-wrap">{item.gathrPostData.title}</Text>
                      </View>
                      <TouchableOpacity className="flex-row pr-2 pl-1 py-1" onPress={async () => {
                        const evt = await findEventInCalendar(item.gathrPostData);
                        if (evt === null) return;
                        const { action } = await openEventInCalendarAsync({ id: evt.id });
                        if (action === "deleted" && now.current.getTime() < item.gathrPostData.startDate) {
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
                    <Text className="text-appSecondary italic font-light">{item.gathrPostData.location}</Text>
                    <Text className="text-appSecondary font-light mb-2">{formatDateRangeLocal(item.gathrPostData.startDate, item.gathrPostData.endDate)}</Text>
                  </TouchableOpacity>
                  <View className="flex-row gap-2 mb-4 h-7">{/* Allow user to change their RSVP status */}
                    {rsvpStatuses.map(([rsvpStatus, rsvpButtonText], idx) =>
                      <TouchableOpacity disabled={now.current.getTime() > item.gathrPostData.startDate} key={idx} className={`my-auto ${rsvpStatus === item.rsvpStatusMap[targetOccurrenceId] ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${now.current.getTime() > item.gathrPostData.startDate ? "opacity-50" : ""}`} onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        acceptOrTentativeOrDeclineEvent(index, rsvpStatus);
                      }}>{/* TODO: handle multiple rsvps */}
                        <Text className={rsvpStatus === item.rsvpStatusMap[targetOccurrenceId] ? "text-appPrimary" : "text-appForeground"}>{rsvpButtonText}</Text>{/* TODO: handle multiple rsvps */}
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
        onEndReached={() => {
          if (postProps !== null) {
            loadMorePosts();
          }
        }}
        onEndReachedThreshold={0.5}
      />
    </View>
  )
}

export default Calendar;