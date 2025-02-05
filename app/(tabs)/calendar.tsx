import { View, Text, AppState, AppStateStatus, TouchableOpacity, Animated, Easing, useWindowDimensions, Pressable, FlatList, ViewToken, LayoutAnimation } from "react-native"
import React, { useCallback, useEffect, useRef, useState, createRef, useMemo } from "react";
import { CalendarBody, CalendarContainer, CalendarHeader, DeepPartial, EventItem, PackedEvent, ThemeConfigs, CalendarKitHandle } from "@howljs/calendar-kit";
import { getCalendarPermissionsAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { Icon } from "@rneui/themed";

import { CalendarLocalLoader, CalendarRemoteLoader } from "@/utils/calendar";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import Drawer from "@/components/drawer";
import { formatDate, handleError } from "@/utils/helpers";
import { AttendanceStatus, ExtendedPermissionStatus, RemoteEventItem } from "@/utils/interfaces";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { rsvpEvent } from "@/utils/api/user";
import { AttendanceCache } from "@/utils/cache";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const calendarTheme: DeepPartial<ThemeConfigs> = {
  colors: {
    primary: colors.appForeground,
    text: colors.appPrimary,
    background: colors.appBackground,
    onBackground: colors.appPrimary,
    border: "#4a4c4f"
  }
}

// [status, display text] mapping
const attendanceStatuses: [AttendanceStatus, string][] = [
  ["accepted", "Going"],
  ["declined", "Not Going"],
  ["tentative", "Maybe"],
];

// interface to determine the dimensions and position of expanding view that appears when calendar item clicked
interface Layout { width: number; height: number; x: number; y: number; color: string, evtId: string }

const Calendar = () => {

  const lastAppState = useRef<AppStateStatus>("unknown"); // we need to recheck calendar permission when app closed and opened in case user changes permission settings
  const eventRefs = useRef<{ [key: string]: React.RefObject<View> }>({}); // ref to track click of event item on calendar
  const router = useRouter();
  // when user comes to calendar tab from another tab, need to check calendar permissions
  // we can't use useEffect since all tabs are mounted at once
  const isFocused = useIsFocused();
  const eventZoomAnimVal = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const { user } = useGlobalContext();
  const calendarRef = useRef<CalendarKitHandle | null>(null); // used to programmatically go to event in calendar when event in drawer clicked

  const [eventList, setEventList] = useState<EventItem[]>([]); // LOCAL event list fetched from device
  const [isEventExpanded, setIsEventExpanded] = useState(false); // calendar event expands when clicked
  const [isExpandEventContentShown, setIsExpandEventContentShown] = useState(false); // show the expanded content partway during animation
  const [isDrawerOpen, setIsDrawerOpen] = useState(false); // side drawer to display upcoming events
  const [expandEventDimensions, setExpandEventDimensions] = useState<Layout>({ width: 0, height: 0, x: 0, y: 0, color: "", evtId: "" });
  const [remoteCalendarData, setRemoteCalendarData] = useState<(string | RemoteEventItem)[] | null>(null); // REMOTE calendar data fetched from azure API

  // every time we click on an event in the calendar, the dimensions to expand are set, and we retrieve the event data of that tapped event
  const tappedEventData = useMemo(() => CalendarLocalLoader.eventMappings[expandEventDimensions.evtId], [expandEventDimensions]);

  // hide expanded event
  const closeEventPreview = () => {
    setTimeout(() => {
      setIsExpandEventContentShown(false);
    }, 25);
    Animated.timing(eventZoomAnimVal, {
      toValue: 0,
      duration: 150,
      useNativeDriver: false,
      easing: Easing.out(Easing.quad)
    }).start(() => { setIsEventExpanded(false); });
  };

  // expand event
  const openEventPreview = (event: PackedEvent) => {
    eventRefs.current[event.id].current?.measure((_, __, width, height, x, y) => {
      setExpandEventDimensions({ width, height, x, y, color: event.color ?? "#000000", evtId: event.id });
      setIsEventExpanded(true);
      setTimeout(() => {
        setIsExpandEventContentShown(true);
      }, 125);
      Animated.timing(eventZoomAnimVal, {
        toValue: 1,
        duration: 150,
        useNativeDriver: false,
        easing: Easing.out(Easing.quad)
      }).start();
    });
  }

  // custom renderer for calendar package
  const renderEvent = useCallback((event: PackedEvent) => {
    // need to retrieve the ref of the current event being rendered, else create one if it doesn't exist
    if (!eventRefs.current.hasOwnProperty(event.id)) {
      eventRefs.current[event.id] = createRef<View>();
    }
    return (
      <TouchableOpacity onPress={() => openEventPreview(event)}>
        <View
          ref={eventRefs.current[event.id]} // pass ref into each event view
          className={`w-full h-full`}
          style={{backgroundColor: event.color}}
        >
          <Text className="text-appPrimary" style={{fontSize: 10}}>{event.title}</Text>
        </View>
      </TouchableOpacity>
    );
  }, []);

  const loadMoreIfLastItemInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<(string | RemoteEventItem)>[] }) => {
    // same concept as feed loader, load more events when last one visible on REMOTE calendar items
    if (viewableItems.length === 0 || CalendarRemoteLoader.events.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === CalendarRemoteLoader.events.length - 1) loadMoreRemoteEvents();
  }, []);

  const loadMoreLocalEvents = (middleDateStr: string) => { // load more from device
    // calendar local loader accepts a "middle date", and loads the events one week before and after (overlap from previous loads discarded)
    CalendarLocalLoader.loadEvents(middleDateStr).then(() => {
      setEventList(CalendarLocalLoader.eventList);
    });
  };
  const loadMoreRemoteEvents = () => {
    // load more events from azure, pagination handled internally
    CalendarRemoteLoader.loadEvents().then(() => {
      setRemoteCalendarData(CalendarRemoteLoader.events);
    });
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
    const now = new Date();
    loadMoreLocalEvents(now.toISOString());
  };

  useEffect(() => { // on open app from background state, re-check permissions in case changed
    const handleStateChange = (currentAppState: AppStateStatus) => {
      if (lastAppState.current === "background" && currentAppState === "active") {
        checkPermissionsAndProceed();
      }
      lastAppState.current = currentAppState;
    };
    const subscription = AppState.addEventListener("change", handleStateChange);
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => { // re-check permissions on focus from another tab
    checkPermissionsAndProceed();
  }, [isFocused]);


  return (
    <View className="bg-appBackground flex-1">{/* Header */}
      <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
        <View className="flex-row items-center h-12 px-4 w-screen">
          <Text className="text-appPrimary text-3xl font-bold mr-auto">My Events</Text>
          <TouchableOpacity className="bg-appForeground rounded py-1 px-2" onPress={() => {
            setIsDrawerOpen(!isDrawerOpen);
            CalendarRemoteLoader.azureToken = user.azureAccessToken!;
            CalendarRemoteLoader.email = user.email;
            if (CalendarRemoteLoader.events.length === 0) {
              loadMoreRemoteEvents();
            }
          }}>
            <Text className="text-appPrimary text-xs">View Upcoming</Text>
          </TouchableOpacity>
        </View>
      </FixedSafeAreaView>{/* Calendar */}
      <View className="flex-1 relative">
        <Drawer
          isOpen={isDrawerOpen}
          onClose={() => { setIsDrawerOpen(false); }}
        >
          <FlatList
            className="pt-2 px-3"
            showsVerticalScrollIndicator={false}
            data={remoteCalendarData ?? []}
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
                <View className="flex-row gap-2 mb-3">{/* Allow user to change their RSVP status */}
                  {attendanceStatuses.map(([attendanceStatus, attendanceButtonText], idx) =>
                    <TouchableOpacity disabled={item.isCancelled} key={idx} className={`${attendanceStatus === item.attendanceStatus ? "bg-appForeground" : ""} border-appForeground rounded-md px-2 py-1 border ${item.isCancelled ? "opacity-50" : ""}`} onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      rsvpEvent(item.id, item.docId, user.azureAccessToken!, attendanceStatus);
                      const newCalendarEvents = [...CalendarRemoteLoader.events]; // need to create deep copy or set state fails
                      (newCalendarEvents[index] as RemoteEventItem).attendanceStatus = attendanceStatus;
                      CalendarRemoteLoader.events = newCalendarEvents; // reassign data in the loader
                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                      AttendanceCache.setAttendanceCacheForEmail(item.docId, user.email, attendanceStatus); // need to update cached attendance state
                      setRemoteCalendarData(newCalendarEvents); // and then set it to the state
                    }}>
                      <Text className={attendanceStatus === item.attendanceStatus ? "text-appPrimary" : "text-appForeground"}>{attendanceButtonText}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View className="h-[1] bg-appSecondary/20 mb-2" />
              </View>
            }
            ListEmptyComponent={
              remoteCalendarData?.length === 0 ?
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
      {isEventExpanded && (
        <>
          <Animated.View className="z-10 w-screen h-screen absolute bg-appBackground" style={{
            opacity: Animated.multiply(eventZoomAnimVal, 0.8), // background goes up to 80% opacity when drawer shown
          }}>
            <Pressable onPress={closeEventPreview}>
              <View className="w-full h-full" />
            </Pressable>
          </Animated.View>
          <Animated.View
            className="z-10 absolute rounded-lg"
            // if on left side of screen, animate to the right, else to the left
            // if on upper half of screen, animate down, else up
            style={{
              left: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [expandEventDimensions.x, expandEventDimensions.x > width / 2 ? expandEventDimensions.x + expandEventDimensions.width - width / 2 : expandEventDimensions.x] }),
              top: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [expandEventDimensions.y, expandEventDimensions.y > height / 2 ? expandEventDimensions.y + expandEventDimensions.height - 150 : expandEventDimensions.y] }),
              width: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [expandEventDimensions.width, width / 2] }),
              height: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [expandEventDimensions.height, 150] }),
              backgroundColor: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [expandEventDimensions.color, colors.appBackground2] }),
            }}
          >
            {isExpandEventContentShown &&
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