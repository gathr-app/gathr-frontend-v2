import { View, Text, AppState, AppStateStatus, TouchableOpacity, Animated, Easing, ScrollView } from "react-native"
import React, { useCallback, useEffect, useRef, useState, createRef } from "react";
import { CalendarBody, CalendarContainer, CalendarHeader, DeepPartial, EventItem, PackedEvent, ThemeConfigs } from "@howljs/calendar-kit";
import { getCalendarPermissionsAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";

import { BasicHeader } from "@/components/header";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { CalendarLoader } from "@/utils/calendar";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const calendarTheme: DeepPartial<ThemeConfigs> = {
  // colors: {
  //   primary: colors.appForeground,
  //   text: colors.appPrimary,
  //   background: colors.appBackground,
  //   onBackground: colors.appPrimary,
  //   border: "#969a97"
  // }
}

interface Layout { width: number; height: number; x: number; y: number; }

const Calendar = () => {

  const calendarIds = useRef<string[]>([]);
  const uniCalendarId = useRef<string | null>(null);
  const lastAppState = useRef<AppStateStatus>("unknown");
  const eventRefs = useRef<{ [key: string]: React.RefObject<View> }>({});
  const calendarWrapperRef = useRef<View | null>(null);
  const [calendarWrapperDimensions, setCalendarWrapperDimensions] = useState<Layout>({ width: 0, height: 0, x: 0, y: 0 });
  const [calendarModalDimensions, setCalendarModalDimensions] = useState<Layout>({ width: 0, height: 0, x: 0, y: 0 });
  const router = useRouter();
  const isFocused = useIsFocused();
  const eventZoomAnimVal = useRef(new Animated.Value(0)).current;

  const [eventList, setEventList] = useState<EventItem[]>([]);
  const [modalShown, setModalShown] = useState(false);
  const [modalContentShown, setModalContentShown] = useState(false);

  const renderEvent = useCallback(
    (event: PackedEvent) => {
      console.log(event.id);
      if (!eventRefs.current.hasOwnProperty(event.id)) {
        eventRefs.current[event.id] = createRef<View>();
      }
      return (
        <TouchableOpacity onPress={() => {
          eventRefs.current[event.id].current?.measure((_, __, width, height, x, y) => {
            setCalendarModalDimensions({ width, height, x, y });
            setModalShown(true);
            setTimeout(() => {
              setModalContentShown(true);
            }, 100);
            Animated.timing(eventZoomAnimVal, {
              toValue: 1,
              duration: 150,
              useNativeDriver: false,
              easing: Easing.out(Easing.quad)
            }).start();
          });
        }}>
          <View
          ref={eventRefs.current[event.id]}
          className="w-full h-full bg-appForeground"
          >
            <Text className="text-appPrimary" style={{fontSize: 10}}>{event.title}</Text>
          </View>
        </TouchableOpacity>
      );
    }, []);

  const loadMoreEvents = (middleDateStr: string) => {
    CalendarLoader.loadEvents(middleDateStr).then(() => {
      setEventList(CalendarLoader.eventList);
    });
  }

  const checkPermissionsAndProceed = async () => {
    let tempPermission
    const isUndetermined = (await getCalendarPermissionsAsync()).status === PermissionStatus.UNDETERMINED;
    if (isUndetermined) {
      await requestCalendarPermissionsAsync();
    }
    [tempPermission] = await CalendarLoader.getExtendedPermissionsAsync();
    if (tempPermission !== "full") {
      router.push("calendarReconnectHelp");
      return;
    }
    const now = new Date();
    loadMoreEvents(now.toISOString());
  };

  const onCalendarLoad = () => {
    calendarWrapperRef.current?.measure((_, __, width, height, x, y) => {
      setCalendarWrapperDimensions({ width, height, x, y });
    });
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
      <BasicHeader headerName="My Calendar" />
      <View className="flex-1" ref={calendarWrapperRef}>
        <CalendarContainer
          onLoad={onCalendarLoad}
          firstDay={7}
          theme={calendarTheme}
          events={eventList}
          onDateChanged={loadMoreEvents}
        >
          <CalendarHeader />
          <CalendarBody renderEvent={renderEvent} />
        </CalendarContainer>
      </View>
      {modalShown && (
        <>
          <Animated.View className="z-10 absolute bg-appBackground" style={{
            opacity: Animated.multiply(eventZoomAnimVal, 0.8),
            left: calendarWrapperDimensions.x,
            top: calendarWrapperDimensions.y,
            width: calendarWrapperDimensions.width,
            height: calendarWrapperDimensions.height
          }} />
          <Animated.View
            className="z-10 absolute rounded-lg"
            style={{
              left: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.x, calendarWrapperDimensions.x + 32] }),
              top: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.y, calendarWrapperDimensions.y + 32] }),
              width: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.width, calendarWrapperDimensions.width - 64] }),
              height: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [calendarModalDimensions.height, calendarWrapperDimensions.height - 64] }),
              backgroundColor: eventZoomAnimVal.interpolate({ inputRange: [0, 1], outputRange: [colors.appForeground, colors.appBackground2] }),
            }}
          >
            {modalContentShown &&
              <>
                <Text className="text-appPrimary text-lg">Test</Text>
                <View className="mb-auto" />
                <TouchableOpacity className="rounded bg-appForeground p-4" onPress={() => {
                  setTimeout(() => {
                    setModalContentShown(false);
                  }, 50);
                  Animated.timing(eventZoomAnimVal, {
                    toValue: 0,
                    duration: 150,
                    useNativeDriver: false,
                    easing: Easing.out(Easing.quad)
                  }).start(() => { setModalShown(false); });
                }}>
                  <Text className="text-appPrimary">Close</Text>
                </TouchableOpacity>
              </>
            }
          </Animated.View>
        </>
      )}
    </View>
  )
}

export default Calendar;