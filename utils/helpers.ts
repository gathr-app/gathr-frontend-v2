import { Notifier, NotifierComponents } from "react-native-notifier";
import { getRandomBytes } from "expo-crypto";
import { AttendanceItem, AttendanceStatus, ExtendedPermissionStatus, GathrPostData, IcsParticipant } from "./interfaces";
import { CalendarType, createEventAsync, EntityTypes, Event, getCalendarPermissionsAsync, getCalendarsAsync, getDefaultCalendarAsync, getEventsAsync } from "expo-calendar";
import { getFirestore } from "@react-native-firebase/firestore";
import { GlobalData } from "@/utils/globalData";
import { Alert, AlertButton, AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export const getCategoryImage = (fileName: string) => `https://firebasestorage.googleapis.com/v0/b/gathr-v2-3afca.appspot.com/o/categories%2F${fileName}.jpg?alt=media`;

export const showAlert = (message: string, color: string = "success") => {
  Notifier.showNotification({
    title: message,
    Component: NotifierComponents.Alert,
    componentProps: {
      alertType: "success",
      backgroundColor: color === "success" ? colors.appSuccess : color === "danger" ? colors.appDanger : color,
    },
  });
};

export const handleError: (err: unknown) => void = (err) => {
  // disable errors in review mode because we are breaking
  // the azure apis that the reviewers don't have access to lol
  if (GlobalData.isReview) return;
  if (typeof err === "string") {
    console.error(err);
    showAlert(err, "danger");
  } else if (err instanceof Error) {
    console.error(err.message);
    showAlert(err.message, "danger");
  }
};

export const fetchJson: (url: string) => Promise<any> = async (url) => {
  const resp = await fetch(url, { method: "GET" });
  if (!resp.ok) { throw new Error(resp.statusText); }
  return await resp.json();
};

export const getUniversityDomain = (email: string) => email.split("@")[1];

export const showTutorialMessage = (key: string, message: string, heading: string = "Quick Tip", actions: AlertButton[] = [{ text: "Got It", style: "cancel" }]) => {
  const formattedKey = `tut_${key}`;
  AsyncStorage.getItem(formattedKey, (_, isViewed) => {
    if (isViewed) return;
    Alert.alert(
      heading,
      message,
      actions,
      { cancelable: true }
    );
    AsyncStorage.setItem(formattedKey, "1");
  });
};

export const formatDateRangeLocal = (startDate: Date | number, endDate: Date | number): string => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    weekday: "long",
    month: "2-digit",
    day: "2-digit",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const part1 = dateFormatter.format(startDate);

  let part2Formatter: Intl.DateTimeFormat;
  const startDateNum = typeof startDate === "number" ? startDate : startDate.getTime();
  const endDateNum = typeof endDate === "number" ? endDate : endDate.getTime();
  if (startDateNum === endDateNum) {
    part2Formatter = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } else {
    part2Formatter = dateFormatter;
  }

  const part2 = `to ${part2Formatter.format(endDate)}`;
  return `${part1} ${part2}`;
};

export const formatDateLocal = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(date);
};

export const formatMonthYearLocal = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "long",
  }).format(date);
};

export const formatTimeLocal = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(date);
};

export const backgroundToActiveOrUnknown = (appStates: { last: AppStateStatus, current: AppStateStatus }): boolean => (
  // on prod builds, the app state on app start is updated to active so this check is sufficient
  // to see if the app is opened from background or inactive state as the "last" will be either
  // background, inactive, or unknown
  (appStates.last !== "active" && appStates.current === "active") ||
  // whereas on dev builds the initial app state is not updated, so we have to account for the
  // case where both are unknown
  (appStates.last === "unknown" && appStates.current === "unknown")
);

export const attendanceStatusFromAttendanceItem = (email: string, attendanceItem: AttendanceItem): AttendanceStatus => (
  attendanceItem.accepted.includes(email) ? "accepted" :
  attendanceItem.declined.includes(email) ? "declined" :
  attendanceItem.tentative.includes(email) ? "tentative" :
  attendanceItem.notResponded.includes(email) ? "notResponded" : "notInvited"
);

export const findEventInCalendar = async (gathrPostData: Partial<GathrPostData>): Promise<Event | null> => {
  const cals = await getCalendarsAsync(EntityTypes.EVENT);
  const calIds = cals.map((cal) => cal.id);
  let foundEvents = await getEventsAsync(calIds, new Date(gathrPostData.startDate!), new Date(gathrPostData.endDate!));
  foundEvents = foundEvents.filter((evt) => evt.title === gathrPostData.title && evt.location === gathrPostData.location);
  if (foundEvents.length === 0) return null;
  return foundEvents[0];
};

export const createEventFromGathrPostData = async (gathrPostData: Partial<GathrPostData>): Promise<string> => {
  const defaultCal = await getDefaultCalendarAsync();
  return await createEventAsync(defaultCal.id, {
    title: gathrPostData.title!,
    startDate: new Date(gathrPostData.startDate!),
    endDate: new Date(gathrPostData.endDate!),
    location: gathrPostData.location!,
  });
};

