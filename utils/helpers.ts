import AsyncStorage from "@react-native-async-storage/async-storage";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import { createEventAsync, EntityTypes, Event, getCalendarsAsync, getDefaultCalendarAsync, getEventsAsync, requestCalendarPermissionsAsync, PermissionStatus, Alarm, Calendar, getCalendarPermissionsAsync, deleteEventAsync } from "expo-calendar";
import { Alert, AppStateStatus, Linking, PermissionsAndroid, Platform } from "react-native";
import { Notifier, NotifierComponents } from "react-native-notifier";
import * as Haptics from "expo-haptics";
import { requestReview } from "expo-store-review";
import { createNanoEvents } from "nanoevents";
import * as Application from "expo-application";

import { GathrPostData, IgGathrPostData, MediaUrlItem, RsvpItem, RsvpStatus } from "./interfaces";
import { GlobalData } from "@/utils/globalData";
import { appConstants, PROJECT_DETAILS } from "@/utils/constants";
import { VideoPlayer } from "expo-video";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export const getCategoryImage = (fileName: string) => `https://firebasestorage.googleapis.com/v0/b/${PROJECT_DETAILS.storageBucket}/o/categories%2F${fileName}.jpg?alt=media`;
export const getOnboardingImage = (id: number) => `https://firebasestorage.googleapis.com/v0/b/${PROJECT_DETAILS.storageBucket}/o/onboarding%2F${id}.png?alt=media`;

export class IsFirstAppOpen {
  private static currentStatus: boolean | null = null;
  static async check(keyModifier: string = "") {
    const isFirstAppOpenKey = `isFirstAppOpenFlag_${keyModifier}`;
    if (this.currentStatus === null) {
      const isFirstAppOpenFlag = await AsyncStorage.getItem(isFirstAppOpenKey);
      if (!isFirstAppOpenFlag) {
        await AsyncStorage.setItem(isFirstAppOpenKey, "true");
        this.currentStatus = true;
      } else {
        this.currentStatus = false;
      }
    }
    return this.currentStatus;
  }
}

export const showAlert = (message: string, color: string = "success") => {
  Haptics.notificationAsync(color === "danger" ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success);
  Notifier.showNotification({
    title: message,
    Component: NotifierComponents.Alert,
    componentProps: {
      backgroundColor: color === "success" ? colors.appSuccess : color === "danger" ? colors.appDanger : color,
      type: "success"
    },
  });
};

export const handleError: (err: unknown) => void = (err) => {
  // disable errors in review mode lol
  if (GlobalData.isReview) return;
  if (typeof err === "string") {
    console.error(err);
    showAlert(err, "danger");
  } else if (err instanceof Error) {
    console.error(err.stack);
    showAlert(err.message, "danger");
  }
};

export const fetchJson: (url: string) => Promise<any> = async (url) => {
  const resp = await fetch(url, { method: "GET" });
  if (!resp.ok) { throw new Error(resp.statusText); }
  return await resp.json();
};

export const getUniversityDomain = (email: string) => email.split("@")[1];

export const showTutorialMessage = async (key: string, message: string, heading: string = "Quick Tip") => {
  const formattedKey = `tut_${key}`;
  const isViewed = await AsyncStorage.getItem(formattedKey);
  if (isViewed) return;
  await AsyncStorage.setItem(formattedKey, "1");
  await new Promise<void>((res) => {
    Alert.alert(
      heading,
      message,
      [{ text: "Got It", style: "cancel", onPress: () => { res(); } }],
      { cancelable: true }
    );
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
  const startDateObj = typeof startDate === "number" ? new Date(startDate) : startDate;
  const endDateObj = typeof endDate === "number" ? new Date(endDate) : endDate;
  if (startDateObj.toDateString() === endDateObj.toDateString()) {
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

export const rsvpStatusFromRsvpItem = (email: string, rsvpItem: RsvpItem): RsvpStatus => (
  rsvpItem.accepted.includes(email) ? "accepted" :
  rsvpItem.declined.includes(email) ? "declined" :
  rsvpItem.tentative.includes(email) ? "tentative" :
  rsvpItem.notResponded.includes(email) ? "notResponded" : "notInvited"
);

export const findEventInCalendar = async (gathrPostData: Partial<GathrPostData>): Promise<Event | null> => {
  const cals = Platform.OS === "ios" ? await getCalendarsAsync(EntityTypes.EVENT) : await getCalendarsAsync();
  const calIds = cals.map((cal) => cal.id);
  let foundEvents = await getEventsAsync(calIds, new Date(gathrPostData.startDate!), new Date(gathrPostData.endDate!));
  foundEvents = foundEvents.filter((evt) => evt.title === gathrPostData.title && evt.location === gathrPostData.location);
  if (foundEvents.length === 0) return null;
  return foundEvents[0];
};

export const createEventFromGathrPostData = async (gathrPostData: Partial<GathrPostData>, rsvpStatus?: RsvpStatus): Promise<string> => {
  let defaultCal: Calendar;
  if (Platform.OS === "ios") {
    defaultCal = await getDefaultCalendarAsync();
  } else {
    const cals = await getCalendarsAsync();
    const primaryCalendar = cals.find(cal => cal.isPrimary);
    if (primaryCalendar) {
      defaultCal = primaryCalendar; // Try to find the primary calendar first
    } else {
      const writableCalendar = cals.find(cal => cal.allowsModifications);
      if (writableCalendar) {
        defaultCal = writableCalendar; // Fallback to any writable calendar
      } else {
        defaultCal = cals[0]; // Fallback to the first calendar if no writable one is found
      }
    }
  }
  const formattedUrl = `https://getgathr.app/app/home?post=${gathrPostData.docId}`;
  const eventOptions: Omit<Partial<Event>, "id" | "organizer"> = {
    title: gathrPostData.title!,
    startDate: new Date(gathrPostData.startDate!),
    endDate: new Date(gathrPostData.endDate!),
    location: gathrPostData.location!,
    notes: (
      rsvpStatus === "accepted" ? `You responded that you're going.\n\nView the event or change your response on Gathr:\n${formattedUrl}` :
      rsvpStatus === "tentative" ? `You responded that you might be going.\n\nView the event or change your response on Gathr:\n${formattedUrl}` :
      `Please RSVP on Gathr:\n${formattedUrl}`
    ),
  };
  const alarms: Alarm[] = [];
  const alarm1Pref = await AsyncStorage.getItem("pref_relativeAlarm");
  if (alarm1Pref !== "none") {
    alarms.push({ relativeOffset: -Number(alarm1Pref ?? "30") });
  }
  const alarm2Pref = await AsyncStorage.getItem("pref_additionalReminderDisabled");
  if (alarm2Pref !== "true" && Platform.OS === "ios") {
    const localDate = new Date(gathrPostData.startDate!);
    localDate.setHours(9, 0, 0, 0);
    alarms.push({ absoluteDate: localDate.toISOString() });
  }
  if (alarms) {
    eventOptions.alarms = alarms;
  }
  const res = await createEventAsync(defaultCal.id, eventOptions);
  return res;
};

export const askAndRedirectIfDeclined = async (prompt: string) => {
  await new Promise<void>((res) => {
    Alert.alert(
      "Well, that's awkward...",
      prompt,
      [
        { text: "Open Settings", onPress: () => {
          Linking.openSettings();
          res();
        }, style: "default" },
        { text: "Cancel", onPress: () => { res(); }, style: "cancel" },
      ],
    );
  });
};

export const requestAllBasePermissions = async (askRedirect: boolean) => {
  let messagingGranted: boolean;
  if (Platform.OS === "ios") {
    const messagingPermissions = await messaging().requestPermission();
    messagingGranted = messagingPermissions === messaging.AuthorizationStatus.AUTHORIZED;
  } else {
    const messagingPermissionsAndroid = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    messagingGranted = messagingPermissionsAndroid === PermissionsAndroid.RESULTS.GRANTED;
  }
  const calendarPermissions = await requestCalendarPermissionsAsync();
  const calendarGranted = calendarPermissions.status === PermissionStatus.GRANTED;
  const denyStr =
    !messagingGranted && !calendarGranted ? "to both access your calendar and send you notifications" :
    !messagingGranted ? "to send you notifications" :
    !calendarGranted ? "to access your calendar" : "";
  if (denyStr) {
    askRedirect && await askAndRedirectIfDeclined(`Gathr needs permission ${denyStr} in order to use this feature! You will not be able to receive real-time event updates if not granted. Please grant access in Settings.`);
    return false;
  } else {
    return true;
  }
};

export const getRecentSemesters = (n: number): string[] => {
  const today = new Date();
  const semesters: string[] = [];
  let year = today.getFullYear();
  let currentSemester: string;

  if (today >= new Date(year, 7, 11)) {
    currentSemester = `FA ${year % 100}`;
  } else if (today >= new Date(year, 4, 6)) {
    currentSemester = `SM ${year % 100}`;
  } else {
    currentSemester = `SP ${year % 100}`;
  }

  for (let i = 0; i < n; i++) {
    semesters.push(currentSemester);

    if (currentSemester.startsWith("FA")) {
      currentSemester = `SM ${year % 100}`;
    } else if (currentSemester.startsWith("SM")) {
      currentSemester = `SP ${year % 100}`;
    } else {
      year--;
      currentSemester = `FA ${year % 100}`;
    }
  }
  return semesters;
};


export const getSemesterDates = (semester: string): { start: Date; end: Date } => {
  const [sem, yearStr] = semester.split(" ");
  const year = 2000 + parseInt(yearStr, 10);
  let start: Date, end: Date;
  if (sem === "SP") {
    start = new Date(year, 0, 1);
    end = new Date(year, 4, 5);
  } else if (sem === "SM") {
    start = new Date(year, 4, 6);
    end = new Date(year, 7, 10);
  } else {
    start = new Date(year, 7, 11);
    end = new Date(year, 11, 31);
  }
  return { start, end };
};

export const formatPercentage = (num: number) => `${isNaN(num) ? 0 : Math.round(num * 100)}%`;

export const requestReviewWithKey = async (key: string) => {
  const key_ = `req_review_${key}`;
  const exists = await AsyncStorage.getItem(key_);
  if (exists !== "true") {
    Alert.alert(
      "Just a moment, please!",
      "Gathr is a passion project built by a few students at the University of Florida—your support goes a long way. If you feel that we've brought some value to your campus experience, then please consider leaving a review :)",
      [
        { text: "Sure!", onPress: () => {
          requestReview();
        }, style: "default" },
        { text: "No thanks", onPress: () => {}, style: "destructive" },
      ],
    );
    await AsyncStorage.setItem(key_, "true");
  }
};

export const handlePushBackgroundOperation = async (message: FirebaseMessagingTypes.RemoteMessage) => {
  const data = message.data as Record<string, string> | undefined;
  if (!data) return;
  if (data.mode === "respondCreate") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    await createEventFromGathrPostData({
      title: data.title,
      startDate: Number(data.startDate),
      endDate: Number(data.endDate),
      location: data.location,
      docId: data.docId,
    });
  } else if (data.mode === "respondUpdate") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    const oldEvt = await findEventInCalendar({
      title: data.oldTitle,
      startDate: Number(data.oldStart),
      endDate: Number(data.oldEnd),
      location: data.oldLocation,
    });
    if (oldEvt !== null) {
      await deleteEventAsync(oldEvt.id);
    }
    await createEventFromGathrPostData({
      title: data.title,
      startDate: Number(data.startDate),
      endDate: Number(data.endDate),
      location: data.location,
      docId: data.docId,
    });
  } else if (data.mode === "respondDelete") {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    const oldEvt = await findEventInCalendar({
      title: data.oldTitle,
      startDate: Number(data.oldStart),
      endDate: Number(data.oldEnd),
      location: data.oldLocation,
      docId: data.docId,
    });
    if (oldEvt !== null) {
      await deleteEventAsync(oldEvt.id);
    }
  }
};

export const aspectRatioFromMediaItem = (mediaItem: MediaUrlItem) => {
  const actualRatio = mediaItem.height / mediaItem.width;
  let scale = 1;
  if (actualRatio > appConstants.FEED_IMAGE_MAX_ASPECT_RATIO) {
    scale = appConstants.FEED_IMAGE_MAX_ASPECT_RATIO / actualRatio;
  }
  const aspectRatio = {
    actual: actualRatio,
    scale: scale,
  };
  return [mediaItem.type, aspectRatio] as [string, { actual: number, scale: number }];
};

export const EventEmitHandler = createNanoEvents();