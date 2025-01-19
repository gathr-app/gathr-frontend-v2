import { Notifier, NotifierComponents } from "react-native-notifier";
import { getRandomBytes } from "expo-crypto";
import { ExtendedPermissionStatus, IcsParticipant } from "./interfaces";
import { CalendarType, Event, EntityTypes, getCalendarPermissionsAsync, getCalendarsAsync, getEventsAsync } from "expo-calendar";
import { EventItem } from "@howljs/calendar-kit";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export class CalendarLoader {
  static uniCalendarId: string | null = null;
  static calendarIds: string[] = [];
  static eventList: EventItem[] = [];
  static eventMappings: { [key: string]: Event } = {};
  static offsetDays = 7;

  static async getExtendedPermissionsAsync(): Promise<[ExtendedPermissionStatus, boolean]> {
    const { status } = await getCalendarPermissionsAsync();
    if (status !== "granted") {
      return [status, false];
    }
    let isExchangeFound = false;
    const calendars = await getCalendarsAsync(EntityTypes.EVENT);
    console.log(calendars)
    this.calendarIds = calendars.map((calendar) => calendar.id);
    for (const calendar of calendars) {
      if (calendar.type === CalendarType.EXCHANGE) {
        isExchangeFound = true;
        if (calendar.source.name.toLowerCase() === "uf") {
          this.uniCalendarId = calendar.id;
          return ["full", true];
        }
      }
    }
    return ["granted", isExchangeFound];
  }

  static async loadEvents(middleDateStr: string) {

    const dateFormatHelper = (allDay: boolean, date: Date | string) => (allDay ? {
      date: new Date(date).toISOString().split("T")[0]
    } : {
      dateTime: typeof date === "string" ? date : date.toISOString()
    });

    const middleDate = new Date(middleDateStr);
    const startDate = new Date(middleDateStr);
    const endDate = new Date(middleDateStr);
    startDate.setDate(middleDate.getDate() - this.offsetDays);
    endDate.setDate(middleDate.getDate() + this.offsetDays);
    const expoEvents = await getEventsAsync(this.calendarIds, startDate, endDate);
    for (const evt of expoEvents) {
      if (!this.eventMappings.hasOwnProperty(evt.id)) {
        this.eventList.push({
          id: evt.id,
          title: evt.title,
          start: dateFormatHelper(evt.allDay, evt.startDate),
          end: dateFormatHelper(evt.allDay, evt.allDay ? evt.startDate : evt.endDate), // for all-day starts=end to prevent timezone issue
          color: colors.appForeground
        });
        this.eventMappings[evt.id] = evt;
      }
    }
  }
}