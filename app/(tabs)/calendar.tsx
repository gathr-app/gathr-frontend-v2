import { View, Text, AppState, AppStateStatus, TouchableOpacity, Animated, Easing, ScrollView, useWindowDimensions, Pressable, FlatList, ViewToken, LayoutAnimation } from "react-native"
import React, { useCallback, useEffect, useRef, useState, createRef, useMemo } from "react";
import { CalendarBody, CalendarContainer, CalendarHeader, DeepPartial, EventItem, PackedEvent, ThemeConfigs, CalendarKitHandle } from "@howljs/calendar-kit";
import { getCalendarPermissionsAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";
import * as Haptics from "expo-haptics";

import { BasicHeader } from "@/components/header";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { CalendarLocalLoader, CalendarRemoteLoader } from "@/utils/calendar";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Icon } from "@rneui/themed";
import Drawer from "@/components/drawer";
import { formatDate } from "@/utils/helpers";
import { AttendanceStatus, RemoteEventItem } from "@/utils/interfaces";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { rsvpEvent } from "@/utils/api/user";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const borderColor = "#d3d6db"

const calendarTheme: DeepPartial<ThemeConfigs> = {
  colors: {
    primary: colors.appForeground,
    text: colors.appPrimary,
    background: colors.appBackground,
    onBackground: colors.appPrimary,
    border: "#4a4c4f"
  }
}

const attendanceStatuses: [AttendanceStatus, string][] = [
  ["accepted", "Going"],
  ["declined", "Not Going"],
  ["tentative", "Maybe"],
];

interface Layout { width: number; height: number; x: number; y: number; color: string, evtId: string }

const Calendar = () => {

  const lastAppState = useRef<AppStateStatus>("unknown");
  const eventRefs = useRef<{ [key: string]: React.RefObject<View> }>({});
  const calendarWrapperRef = useRef<View | null>(null);
  const router = useRouter();
  const isFocused = useIsFocused();
  const eventZoomAnimVal = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const { user } = useGlobalContext();
  const calendarRef = useRef<CalendarKitHandle | null>(null);

  const [eventList, setEventList] = useState<EventItem[]>([]);
  const [modalShown, setModalShown] = useState(false);
  const [modalContentShown, setModalContentShown] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [calendarModalDimensions, setCalendarModalDimensions] = useState<Layout>({ width: 0, height: 0, x: 0, y: 0, color: "", evtId: "" });
  const [remoteCalendarData, setRemoteCalendarData] = useState<(string | RemoteEventItem)[]>([]);

  const tappedEventData = useMemo(() => CalendarLocalLoader.eventMappings[calendarModalDimensions.evtId], [calendarModalDimensions]);

  const closeEventPreview = () => {
    setTimeout(() => {
      setModalContentShown(false);
    }, 25);
    Animated.timing(eventZoomAnimVal, {
      toValue: 0,
      duration: 150,
      useNativeDriver: false,
      easing: Easing.out(Easing.quad)
    }).start(() => { setModalShown(false); });
  };

  const openEventPreview = (event: PackedEvent) => {
    eventRefs.current[event.id].current?.measure((_, __, width, height, x, y) => {
      setCalendarModalDimensions({ width, height, x, y, color: event.color ?? "#000000", evtId: event.id });
      setModalShown(true);
      setTimeout(() => {
        setModalContentShown(true);
      }, 125);
      Animated.timing(eventZoomAnimVal, {
        toValue: 1,
        duration: 150,
        useNativeDriver: false,
        easing: Easing.out(Easing.quad)
      }).start();
    });
  }

  const renderEvent = useCallback((event: PackedEvent) => {
    if (!eventRefs.current.hasOwnProperty(event.id)) {
      eventRefs.current[event.id] = createRef<View>();
    }
    return (
      <TouchableOpacity onPress={() => openEventPreview(event)}>
        <View
          ref={eventRefs.current[event.id]}
          className={`w-full h-full`}
          style={{backgroundColor: event.color}}
        >
          <Text className="text-appPrimary" style={{fontSize: 10}}>{event.title}</Text>
        </View>
      </TouchableOpacity>
    );
  }, []);

  const loadMoreIfLastItemInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<(string | RemoteEventItem)>[] }) => {
    if (viewableItems.length === 0 || CalendarRemoteLoader.events.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === CalendarRemoteLoader.events.length - 1) loadMoreRemoteEvents();
  }, []);

  const loadMoreLocalEvents = (middleDateStr: string) => {
    CalendarLocalLoader.loadEvents(middleDateStr).then(() => {
      setEventList(CalendarLocalLoader.eventList);
    });
  };
  const loadMoreRemoteEvents = () => {
    CalendarRemoteLoader.loadEvents().then(() => {
      setRemoteCalendarData(CalendarRemoteLoader.events);
    });
  };

  const checkPermissionsAndProceed = async () => {
    let tempPermission
    const isUndetermined = (await getCalendarPermissionsAsync()).status === PermissionStatus.UNDETERMINED;
    if (isUndetermined) {
      await requestCalendarPermissionsAsync();
    }
    [tempPermission] = await CalendarLocalLoader.getExtendedPermissionsAsync();
    if (tempPermission !== "full") {
      router.push("calendarReconnectHelp");
      return;
    }
    const now = new Date();
    loadMoreLocalEvents(now.toISOString());
  };

  useEffect(() => {
    const handleStateChange = (currentAppState: AppStateStatus) => {
      if (lastAppState.current === "background" && currentAppState === "active") {
        checkPermissionsAndProceed();
      }
      lastAppState.current = currentAppState;
    };
    const subscription = AppState.addEventListener("change", handleStateChange);
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => {
    checkPermissionsAndProceed();
  }, [isFocused]);


  return (
    <View className="bg-appBackground flex-1">
      <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center h-12 px-4 w-screen">
          <Text className="text-appPrimary text-xl font-bold mr-auto">My Events</Text>
          <TouchableOpacity className="bg-appForeground rounded py-1 px-2" onPress={() => {
            setIsDrawerOpen(!isDrawerOpen);
            CalendarRemoteLoader.azureToken = user.azureAccessToken!;
            CalendarRemoteLoader.email = user.email;
            if (CalendarRemoteLoader.events.length === 0) {
              loadMoreRemoteEvents();
            }
          }}>
            <Text className="text-appPrimary text-xs italic">View Upcoming</Text>
          </TouchableOpacity>
        </View>
      </FixedSafeAreaView>
      <View className="flex-1 relative" ref={calendarWrapperRef}>
        <Drawer
          isOpen={isDrawerOpen}
          onClose={() => { setIsDrawerOpen(false); }}
        >
          <FlatList
            className="pt-2 px-3"
            showsVerticalScrollIndicator={false}
            data={remoteCalendarData}
            keyExtractor={(_, index) => index.toString()}
            renderItem={({ item, index }) =>
              typeof item === "string" ?
              <Text className="text-appSecondary font-semibold mt-2 mb-4">{item}</Text> :
              <View>
                <TouchableOpacity onPress={() => {
                  setIsDrawerOpen(false);
                  calendarRef.current?.goToDate({
                    date: item.start.toISOString(),
                    hourScroll: true,
                  });
                }}>
                  <View className="flex-row justify-between items-baseline mb-[-2]">
                    <Text className="text-appPrimary text-lg font-semibold">{item.title}</Text>
                    <Icon
                      color={colors.appPrimary}
                      name="arrow-forward-ios"
                      size={20}
                      type="material"
                    />
                  </View>
                  <Text className="text-appSecondary italic font-light">{item.location}</Text>
                  <Text className="text-appSecondary font-light mb-2">{formatDate(item.start, item.end)}</Text>
                </TouchableOpacity>
                <View className="flex-row gap-2 mb-3">
                  {attendanceStatuses.map(([attendanceStatus, attendanceButtonText], idx) =>
                    <TouchableOpacity disabled={item.isCancelled} key={idx} className={`${attendanceStatus === item.attendanceStatus ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${item.isCancelled ? "opacity-50" : ""}`} onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      rsvpEvent(item.id, item.docId, user.azureAccessToken!, attendanceStatus);
                      const newCalendarEvents = [...CalendarRemoteLoader.events];
                      (newCalendarEvents[index] as RemoteEventItem).attendanceStatus = attendanceStatus;
                      CalendarRemoteLoader.events = newCalendarEvents;
                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                      setRemoteCalendarData(newCalendarEvents);
                    }}>
                      <Text className={attendanceStatus === item.attendanceStatus ? "text-appPrimary" : "text-appForeground"}>{attendanceButtonText}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View className="h-[1] bg-appSecondary/20 mb-2" />
              </View>
            }
            ListEmptyComponent={
              !CalendarRemoteLoader.isLoading ?
                <Text className="text-appPrimary italic font-light mx-auto my-8">No upcoming events</Text> :
                <View className="mt-6">
                  <Spinner />
                </View>
            }
            onViewableItemsChanged={loadMoreIfLastItemInView}
          />
        </Drawer>
        <CalendarContainer
          ref={calendarRef}
          firstDay={7}
          theme={calendarTheme}
          events={eventList}
          onDateChanged={loadMoreLocalEvents}
        >
          <CalendarHeader
            renderEvent={renderEvent}
          />
          <CalendarBody renderEvent={renderEvent} hourFormat="h A" />
        </CalendarContainer>
      </View>
      {modalShown && (
        <>
          <Animated.View className="z-10 w-screen h-screen absolute bg-appBackground" style={{
            opacity: Animated.multiply(eventZoomAnimVal, 0.8),
          }}>
            <Pressable onPress={closeEventPreview}>
              <View className="w-full h-full" />
            </Pressable>
          </Animated.View>
          <Animated.View
            className="z-10 absolute rounded-lg"
            style={{
              left: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.x, calendarModalDimensions.x > width / 2 ? calendarModalDimensions.x + calendarModalDimensions.width - width / 2 : calendarModalDimensions.x] }),
              top: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.y, calendarModalDimensions.y > height / 2 ? calendarModalDimensions.y + calendarModalDimensions.height - 150 : calendarModalDimensions.y] }),
              width: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.width, width / 2] }),
              height: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.height, 150] }),
              backgroundColor: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.color, colors.appBackground2] }),
            }}
          >
            {modalContentShown &&
              <TouchableOpacity className="flex-1 p-2" onPress={closeEventPreview}>
                <Text className="text-appPrimary font-bold mb-1">{tappedEventData.title}</Text>
                <View className="w-full bg-appSecondary h-[0.5] mb-2" />
                <Text className="text-appSecondary text-sm">{formatDate(tappedEventData.start, tappedEventData.end)}</Text>
                <Text className="text-appSecondary text-sm italic">{tappedEventData.location}</Text>
              </TouchableOpacity>
            }
          </Animated.View>
        </>
      )}
    </View>
  )
}

export default Calendar;