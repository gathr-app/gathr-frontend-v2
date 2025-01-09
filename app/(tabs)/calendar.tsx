import { View, Text, useWindowDimensions, TouchableOpacity, AppState, AppStateStatus, Alert, Linking } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarBody, CalendarContainer, CalendarHeader } from "@howljs/calendar-kit";
import { CalendarType, EntityTypes, getCalendarPermissionsAsync, getCalendarsAsync, PermissionStatus, requestCalendarPermissionsAsync } from "expo-calendar";

import { BasicHeader } from "@/components/header";
import { Icon } from "@rneui/themed";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { getExtendedPermissionsAsync } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const Calendar = () => {

  const calendarIds = useRef<string[]>([]);
  const uniCalendarId = useRef<string | null>(null);
  const lastAppState = useRef<AppStateStatus>("unknown");
  const router = useRouter();
  const isFocused = useIsFocused();

  const checkPermissionsAndModalIfNeeded = async () => {
    let calendarId, tempPermission
    const isUndetermined = (await getCalendarPermissionsAsync()).status === PermissionStatus.UNDETERMINED;
    if (isUndetermined) {
      await requestCalendarPermissionsAsync();
    }
    [calendarId, tempPermission] = await getExtendedPermissionsAsync();
    if (tempPermission !== "full") {
      router.push("calendarReconnectHelp");
    }
  };

  useEffect(() => {
    const handleStateChange = (currentAppState: AppStateStatus) => {
      if (lastAppState.current === "background" && currentAppState === "active") {
        checkPermissionsAndModalIfNeeded();
      }
      lastAppState.current = currentAppState;
    };
    const subscription = AppState.addEventListener("change", handleStateChange);
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => {
    checkPermissionsAndModalIfNeeded();
  }, [isFocused]);


  return (
    <View className="bg-appBackground flex-1">
      <BasicHeader headerName="My Calendar" />
      <CalendarContainer>
        <CalendarHeader />
        <CalendarBody />
      </CalendarContainer>
    </View>
  )
}

export default Calendar;