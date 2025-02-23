import { Notifier, NotifierComponents } from "react-native-notifier";
import { getRandomBytes } from "expo-crypto";
import { AttendanceItem, AttendanceStatus, ExtendedPermissionStatus, IcsParticipant } from "./interfaces";
import { CalendarType, EntityTypes, getCalendarPermissionsAsync, getCalendarsAsync } from "expo-calendar";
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

export const getBase64FromUrl: (imageUrl: string) => Promise<string> = async (imageUrl) => {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(`Received unexpected type: ${typeof reader.result}`)
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return "";
  }
};

export const getUniversityDomain = (email: string) => email.split("@")[1];

export const createMimeText = (method: "create" | "update" | "delete" | "send_yourself", igId: string, eventTitle: string, description: string, start: Date, end: Date, organizer: IcsParticipant, invitees: string[], location: string, imageUrl: string, iCalUid: string, iCalSequence: number, updateMessage: string) => {

  const generateBoundary = () => {
    const randomBytes = getRandomBytes(16); // 16 bytes = 128 bits
    return `----=_Part_${Buffer.from(randomBytes).toString("hex")}`;
  };

  const foldIcsLines = (icsContent: string) => icsContent
    .split("\n")
    .map(line => {
      if (line.length <= 75) {
        return line;
      }
      let foldedLine = "";
      while (line.length > 74) {
        foldedLine += line.slice(0, 74) + "\n ";
        line = line.slice(74);
      }
      foldedLine += line;
      return foldedLine;
    })
    .join("\n"); // https://www.rfc-editor.org/rfc/rfc5545

  const formatUtcDate = (date: Date) => date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

  const escapeIcs = (str: string) => str
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;")
    .replaceAll("\\", "\\\\");

  const escapeHtml = (str: string) => str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  const escapeMime = (str: string) => str
    .replace(/[\r\n]/g, "") // Remove newlines
    .replace(/[\x00-\x1F]/g, "") // Remove control characters

  const timeZone = getTimeZone();
  const now = new Date();
  const formattedInvitees = invitees.map((invitee) =>
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;CN=${escapeIcs(invitee)}:mailto:${invitee}`
  ).join("\n");
  const formattedRecipients = invitees.join(",");

  const outerBoundary = generateBoundary();
  const innerBoundary = generateBoundary();

  const subject = `${method === "delete" ? "Canceled" : organizer.name} - ${eventTitle}`;

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style type="text/css">
        body,
        table,
        td,
        a {
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
        }

        body,
        html {
            margin: 0;
            padding: 0;
            width: 100% !important;
        }

        h1,
        h2,
        p,
        a,
        span {
            font-family: Arial, sans-serif;
            line-height: 1.3;
        }

        img {
            width: 100%;
            max-height: 300px;
            display: block;
            object-fit: cover;
        }

        .container {
            width: 100%;
            padding: 10px;
            max-width: 600px;
            margin: 0 auto;
        }

        .content {
            padding: 1em;
            text-align: left;
        }

        h1,
        h2 {
            font-size: 20px;
            margin: 0;
        }

        .footer {
            border-top: thin solid #000;
            text-align: center;
            padding-top: 10px;
            font-size: 12px;
            color: #555;
        }

        .footer a {
            color: #555;
            text-decoration: none;
        }

        .footer p {
            margin: 5px;
        }
    </style>
</head>

<body>
    <div lang="en" dir="ltr" style="padding:0; margin:0;">
        <table class="container" role="presentation" cellspacing="0" cellpadding="0" align="center" style="border-collapse:collapse; width:100%; max-width:600px;">
            <tr>
                <td>
                    <table role="presentation" cellspacing="0" cellpadding="0" style="border-collapse:collapse; width:100%;">
                        <tr>
                            <td style="width:50%; padding-left:10px; padding-right:10px; vertical-align:middle;">
                                <img src="${imageUrl}" alt="Event Image" />
                            </td>
                            <td style="width:50%; padding:10px; vertical-align:middle;">
                                <h2>${escapeHtml(subject)}</h2>
                                <span style="color: #333;">${formatDateRangeLocal(start, end)}</span>
                                ${method !== "delete" ? `
                                  <div style="height: 10px;"></div>
                                  <span style="color: #555;">Click on <i>Accept</i> or <i>Decline</i> to let them know if you're coming!</span>
                                ` : ""}
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
            <tr>
                <td class="content">
                    <p>${updateMessage.trim() === "" ? escapeHtml(description).replaceAll("\n", "<br>") : escapeHtml(updateMessage).replaceAll("\n", "<br>")}</p>
                </td>
            </tr>
            <tr>
                <td class="footer">
                    <p>Powered by Gathr</p>
                    <p><a href="https://getgathr.app/app/settings?setting=manageOrgs">Manage Notifications</a></p>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>`

  const icsText = `BEGIN:VCALENDAR
PRODID:-//Marchforth Corporation//Gathr//EN
VERSION:2.0
CALSCALE:GREGORIAN
METHOD:REPLY
BEGIN:VTIMEZONE
TZID:${timeZone}
END:VTIMEZONE
BEGIN:VEVENT
X-MICROSOFT-DISALLOW-COUNTER:TRUE
DTSTART:${formatUtcDate(start)}
DTEND:${formatUtcDate(end)}
DTSTAMP:${formatUtcDate(now)}
ORGANIZER;CN=${escapeIcs(organizer.name)}:mailto:${organizer.email}
UID:${iCalUid}@getgathr.app
${formattedInvitees}
CREATED:${formatUtcDate(now)}
X-ALT-DESC;FMTTYPE=text/html:${escapeIcs(htmlContent)}
LAST-MODIFIED:${formatUtcDate(now)}
LOCATION:${escapeIcs(location)}
SEQUENCE:${iCalSequence}
STATUS:${method === "delete" ? "CANCELLED" : "CONFIRMED"}
SUMMARY:${escapeIcs(eventTitle)}
TRANSP:OPAQUE
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:This is an event reminder
TRIGGER:-P0DT0H30M0S
END:VALARM
END:VEVENT
END:VCALENDAR`

  return `From: ${organizer.email}
To: ${formattedRecipients}
Subject: ${escapeMime(subject)}
Content-Type: multipart/mixed;
	boundary="${outerBoundary}"
MIME-Version: 1.0

--${outerBoundary}
Content-Type: multipart/alternative;
	boundary="${innerBoundary}"

--${innerBoundary}
Content-Type: text/html; charset="utf-8"
Content-Transfer-Encoding: base64

${Buffer.from(htmlContent).toString("base64")}

--${innerBoundary}
Content-Type: text/calendar; charset="utf-8"; method=${method === "delete" ? "CANCEL" : "REQUEST"}
Content-Transfer-Encoding: base64

${Buffer.from(foldIcsLines(icsText)).toString("base64")}

--${innerBoundary}--

--${outerBoundary}--
`;
};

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

export const formatDateRangeLocal = (startDate: Date, endDate: Date): string => {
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
  if (startDate.toDateString() === endDate.toDateString()) {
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

export const formatDateLocal = (date: Date) => {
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

export const formatMonthYearLocal = (date: Date) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "long",
  }).format(date);
};

export const formatTimeLocal = (date: Date) => {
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