import AsyncStorage from "@react-native-async-storage/async-storage";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import { createEventAsync, EntityTypes, Event, getCalendarsAsync, getDefaultCalendarAsync, getEventsAsync, requestCalendarPermissionsAsync, PermissionStatus, Alarm, Calendar, getCalendarPermissionsAsync, deleteEventAsync, getEventAsync, createCalendarAsync, SourceType, CalendarAccessLevel } from "expo-calendar";
import { Alert, Linking, PermissionsAndroid, Platform } from "react-native";
import { Notifier, NotifierComponents } from "react-native-notifier";
import * as Haptics from "expo-haptics";
import { requestReview } from "expo-store-review";
import { createNanoEvents } from "nanoevents";
import { GathrPostData, MediaUrlItem, RsvpStatus } from "./interfaces";
import { GlobalData } from "@/utils/globalData";
import { appConstants, PROJECT_DETAILS } from "@/utils/constants";
import colors from "@/colors";
import { StackAnimationTypes } from "react-native-screens";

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
    console.error(err.message);
    showAlert(err.message, "danger");
  }
};

export const fetchJson: (url: string) => Promise<any> = async (url) => { // eslint-disable-line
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

export const formatDateIsoLocal = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateObj = typeof date === "number" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dateObj);
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}:${getPart("minute")}`;
};

export class RelevantCalendarId {
  private static calendarId: string | null = null;
  private static inFlight: Promise<string> | null = null;
  static async get(): Promise<string> {
    if (this.calendarId) {
      return this.calendarId;
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    this.inFlight = (async () => {
      let id: string;

      if (Platform.OS === "ios") {
        const defaultCal = await getDefaultCalendarAsync();

        if (defaultCal.allowsModifications) {
          id = defaultCal.id;
        } else {
          const cals = await getCalendarsAsync(EntityTypes.EVENT);
          const writableCal = cals.find(cal => cal.allowsModifications);

          if (writableCal) {
            id = writableCal.id;
          } else {
            id = await createCalendarAsync({
              title: "Gathr Events",
              sourceId: defaultCal.source!.id,
              accessLevel: CalendarAccessLevel.OWNER,
            });
          }
        }
      } else {
        const cals = await getCalendarsAsync(EntityTypes.EVENT);
        const writableCal =
          cals.find(cal => cal.isPrimary && cal.allowsModifications) ??
          cals.find(cal => cal.allowsModifications);

        if (writableCal) {
          id = writableCal.id;
        } else {
          id = await createCalendarAsync({
            title: "Gathr Events",
            source: { name: "Gathr", type: SourceType.LOCAL },
            accessLevel: CalendarAccessLevel.OWNER,
          });
        }
      }
      this.calendarId = id;
      this.inFlight = null;
      return id;
    })();
    return this.inFlight;
  }
  static reset() {
    this.calendarId = null;
    this.inFlight = null;
  }
}

const getAlarms = async (startDate: number) => {
  const alarms: Alarm[] = [];
  const alarm1Pref = await AsyncStorage.getItem("pref_relativeAlarm");
  if (alarm1Pref !== "none") {
    alarms.push({ relativeOffset: -Number(alarm1Pref ?? "30") });
  }
  const alarm2Pref = await AsyncStorage.getItem("pref_additionalReminderDisabled");
  if (alarm2Pref !== "true" && Platform.OS === "ios") {
    const localDate = new Date(startDate);
    localDate.setHours(9, 0, 0, 0);
    alarms.push({ absoluteDate: localDate.toISOString() });
  }
  return alarms;
};

export const findCalendarEvent = async (startDate: number, endDate: number, title: string, location: string): Promise<Event | null> => {
  const calId = await RelevantCalendarId.get();
  let foundEvents = await getEventsAsync([calId], new Date(startDate), new Date(endDate));
  foundEvents = foundEvents.filter((evt) => evt.title === title && evt.location === location);
  if (foundEvents.length === 0) return null;
  return foundEvents[0];
};

export const createCalendarEventIfNotExists = async (gathrPostData: Pick<GathrPostData, "docId" | "startDate" | "endDate" | "title" | "location">): Promise<void> => {
  const { startDate, endDate, title, location } = gathrPostData;
  const calId = await RelevantCalendarId.get();
  const foundEvent = await findCalendarEvent(startDate, endDate, title, location);
  if (foundEvent !== null) return;
  const formattedUrl = `https://getgathr.app/app/home?post=${gathrPostData.docId}`;
  const notes = `Please RSVP on Gathr:\n${formattedUrl}`;
  const eventOptions: Omit<Partial<Event>, "id" | "organizer"> = {
    title: title,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    location: location,
    notes: notes,
  };
  const alarms = await getAlarms(startDate);
  if (alarms.length) {
    eventOptions.alarms = alarms;
  }
  await createEventAsync(calId, eventOptions);
};

export const deleteCalendarEventIfExists = async (gathrPostData: Pick<GathrPostData, "startDate" | "endDate" | "title" | "location">): Promise<void> => {
  const { startDate, endDate, title, location } = gathrPostData;
  const foundEvent = await findCalendarEvent(startDate, endDate, title, location);
  if (foundEvent === null) return;
  await deleteEventAsync(foundEvent.id);
};

export const applyCalendarDiff = async (postId: string, oldTitle: string, newTitle: string, diff: { method: "ADD" | "REMOVE"; location: string; startDate: number; endDate: number; }[]): Promise<void> => {
  const calId = await RelevantCalendarId.get();
  const formattedUrl = `https://getgathr.app/app/home?post=${postId}`;
  const notes = `Please RSVP on Gathr:\n${formattedUrl}`;
  await Promise.all(diff.map(async (item) => {
    let foundEvents = await getEventsAsync([calId], new Date(item.startDate), new Date(item.endDate));
    foundEvents = foundEvents.filter((evt) => evt.title === oldTitle && evt.location === item.location);
    if (item.method === "ADD") {
      if (foundEvents.length !== 0) return null;
      const eventOptions: Omit<Partial<Event>, "id" | "organizer"> = {
        title: newTitle,
        startDate: new Date(item.startDate),
        endDate: new Date(item.endDate),
        location: item.location,
        notes: notes,
      };
      const alarms = await getAlarms(item.startDate);
      if (alarms.length) {
        eventOptions.alarms = alarms;
      }
      return await createEventAsync(calId, eventOptions);
    } else {
      if (foundEvents.length === 0) return null;
      return deleteEventAsync(foundEvents[0].id);
    }
  }));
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
    if (askRedirect) {
      await askAndRedirectIfDeclined(`Gathr needs permission ${denyStr} in order to use this feature! You will not be able to receive real-time event updates if not granted. Please grant access in Settings.`);
    }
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
  if (["postCreate", "postUpdate", "postDelete"].includes(data.mode)) {
    const permission = await getCalendarPermissionsAsync();
    if (!permission.granted) return;
    await applyCalendarDiff(data.docId, data.oldTitle, data.title, JSON.parse(data.diff));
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

export const withNavigationAnimation = (func: () => any, anim: StackAnimationTypes = "fade") => {
  EventEmitHandler.emit("configureNavigationAnimation", anim);
  func();
};

export const LINK_REGEX = /\b(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z0-9-]{2,}(?:\/[^\s]*)?/gi;


export const debounce = <T extends (...args: any[]) => void>(func: T, wait: number) => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      func(...args);
    }, wait);
  };
};
