import { Notifier, NotifierComponents } from "react-native-notifier";
import { getRandomBytes } from "expo-crypto";
import { AttendanceStatus, ExtendedPermissionStatus, GathrPostData, IcsParticipant, RemoteEventItem } from "./interfaces";
import { CalendarType, Event, EntityTypes, getCalendarPermissionsAsync, getCalendarsAsync, getEventsAsync } from "expo-calendar";
import { EventItem } from "@howljs/calendar-kit";
import { handleError } from "./helpers";
import { getFirestore } from "@react-native-firebase/firestore";
import { AttendanceCache } from "./cache";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export class CalendarLocalLoader {
  static uniCalendarIds: string[] = [];
  static calendarIds: string[] = [];
  static eventList: EventItem[] = [];
  static eventMappings: { [key: string]: {
    id: string,
    title: string,
    start: Date,
    end: Date,
    calendarId: string,
    location: string
  } } = {};
  static offsetDays = 7;
  static uniColor = "#e67f30";

  static async getExtendedPermissionsAsync(): Promise<[ExtendedPermissionStatus, boolean]> {
    const { status } = await getCalendarPermissionsAsync();
    if (status !== "granted") {
      return [status, false];
    }
    let isExchangeFound = false;
    const calendars = await getCalendarsAsync(EntityTypes.EVENT);
    this.calendarIds = calendars.map((calendar) => calendar.id);
    for (const calendar of calendars) {
      if (calendar.type === CalendarType.EXCHANGE) {
        isExchangeFound = true;
        if (calendar.source.name.toLowerCase() === "uf") {
          this.uniCalendarIds.push(calendar.id);
        }
      }
    }
    return [this.uniCalendarIds.length === 0 ? "granted" : "full", isExchangeFound];
  }

  // ***** REMOVED *****
  // static async loadEvents(middleDateStr: string) {

  //   const dateFormatHelper = (allDay: boolean, date: Date | string) => (allDay ? {
  //     date: new Date(date).toISOString().split("T")[0]
  //   } : {
  //     dateTime: typeof date === "string" ? date : date.toISOString()
  //   });

  //   const middleDate = new Date(middleDateStr);
  //   const startDate = new Date(middleDateStr);
  //   const endDate = new Date(middleDateStr);
  //   startDate.setDate(middleDate.getDate() - this.offsetDays);
  //   endDate.setDate(middleDate.getDate() + this.offsetDays);
  //   const expoEvents = await getEventsAsync(this.calendarIds, startDate, endDate);
  //   for (const evt of expoEvents) {
  //     if (!this.eventMappings.hasOwnProperty(evt.id)) {
  //       this.eventList.push({
  //         id: evt.id,
  //         title: evt.title,
  //         start: dateFormatHelper(evt.allDay, evt.startDate),
  //         end: dateFormatHelper(evt.allDay, evt.allDay ? evt.startDate : evt.endDate), // for all-day starts=end to prevent timezone issue
  //         color: this.uniCalendarIds.includes(evt.calendarId) ? this.uniColor : colors.appForeground,
  //       });
  //       this.eventMappings[evt.id] = {
  //         id: evt.id,
  //         title: evt.title,
  //         start: new Date(evt.startDate),
  //         end: new Date(evt.endDate),
  //         calendarId: evt.calendarId,
  //         location: evt.location,
  //       };
  //     }
  //   }
  // }
};

// ***** REMOVED *****
// export class CalendarRemoteLoader {
//   static azureToken = "";
//   static events: (string | RemoteEventItem)[] = [];
//   static batchSize = 5;
//   static nextLink: string | null = null;
//   static noMoreLeft = false;
//   static isLoading = false;
//   static lastLocalString = "";
//   static firestore = getFirestore();
//   static email = "";

//   static setCredentials = (email: string, tok: string) => {
//     this.email = email;
//     this.azureToken = tok;
//   }

//   static loadEvents = async () => {
//     if (this.noMoreLeft || this.isLoading) return;
//     this.isLoading = true;

//     const baseUrl = `https://graph.microsoft.com/v1.0/me/events?$top=${this.batchSize}&$filter=start/dateTime ge '${new Date().toISOString()}'&$orderby=start/dateTime asc`;
//     const url = this.nextLink ?? baseUrl;

//     try {
//       if (!this.azureToken) throw new Error("Azure token not set");
//       if (!this.email) throw new Error("Email not set");
//       const response = await fetch(url, {
//         method: "GET",
//         headers: {
//           Authorization: `Bearer ${this.azureToken}`,
//           "Content-Type": "application/json",
//         },
//       });
//       if (!response.ok) {
//         throw new Error("Failed to fetch events");
//       }
//       const data = await response.json();
//       const fetchedEvents = data.value ?? [];

//       const newEventPromises: Promise<string | RemoteEventItem>[] = [];
//       fetchedEvents.forEach((event: any, idx: number) => {
//         const start = new Date(`${event.start.dateTime}Z`);
//         const newLocaleString = start.toLocaleDateString("en-US", { year: "numeric", month: "long" });
//         if (newLocaleString !== this.lastLocalString) {
//           newEventPromises.push(Promise.resolve(newLocaleString));
//           this.lastLocalString = newLocaleString;
//         }
//         newEventPromises.push(new Promise((res) => {
//           const eventId = event.uid?.split("@getgathr.app")?.[0];
//           AttendanceCache.getAttendanceStatusForEmail(eventId, this.email, true).then((attendanceStatus) => {
//             res({
//               title: event.subject ?? "",
//               location: event.location?.displayName ?? "",
//               start: start,
//               end: new Date(`${event.end.dateTime}Z`),
//               id: event.id,
//               docId: eventId,
//               attendanceStatus: attendanceStatus ?? "notResponded",
//               isCancelled: event.isCancelled,
//             });
//           });
//         }));
//       });
//       const newEvents = await Promise.all(newEventPromises);
//       this.events = [...this.events, ...newEvents];
//       this.nextLink = data["@odata.nextLink"] ?? null;
//       if (!this.nextLink) this.noMoreLeft = true;
//     } catch (error) {
//       handleError(error);
//     } finally {
//       this.isLoading = false;
//     }
//   };
// };

export const findEventFromAzure = async (tok: string, startDate: Date, endDate: Date, verifyUid: string, ): Promise<string | null> => {
  const searchStart = startDate.toISOString();
  const searchEnd = endDate.toISOString();
  const url = `https://graph.microsoft.com/v1.0/me/events?$filter=start/dateTime eq '${searchStart}' and end/dateTime eq '${searchEnd}'`;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tok}`,
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error("Failed to fetch events");
    }
    const data = await response.json();
    const fetchedEvents = data.value ?? [];
    const targetEvt = fetchedEvents.find((evt: any) => evt.uid?.split("@getgathr.app")?.[0] === verifyUid);
    if (!targetEvt) {
      return null;
    }
    return targetEvt.id;
  } catch (error) {
    handleError(error);
    return null;
  }
}
