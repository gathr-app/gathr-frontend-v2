import { Notifier, NotifierComponents } from "react-native-notifier";
import { IcsParticipant } from "./interfaces";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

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

export const formatDate = (startDate: Date, endDate: Date): string => {
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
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

export const createICSFile = (eventTitle: string, start: Date, end: Date, organizer: IcsParticipant, invitees: IcsParticipant[], location: string, icsUid: string, sequence: number = 0) => {
  const formatDate = (date: Date) => {
    return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  };

  const formatDateTimeWithTimeZone = (date: Date, tzid: string) => {
    return `${tzid}:${date.toISOString().replace(/[-:]/g, "").split(".")[0]}`;
  };

  const getTimeZone = () => {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  };

  const timeZone = getTimeZone();
  const dtStamp = new Date();
  const formattedStart = formatDateTimeWithTimeZone(start, timeZone);
  const formattedEnd = formatDateTimeWithTimeZone(end, timeZone);
  const formattedDtStamp = formatDate(dtStamp);

  const formattedInvitees = invitees.map((invitee) => {
    return `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=${invitee.name}:mailto:${invitee.email}`;
  }).join("\n");

  return `From: Rithik Raja <raja.rithik@ufl.edu>
To: Rithik Raja <raja.rithik@ufl.edu>
Subject: Test Message
Content-Type: multipart/mixed;
	boundary="_004_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_"
MIME-Version: 1.0

--_004_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: multipart/alternative;
	boundary="_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_"

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: text/plain; charset="iso-8859-1"
Content-Transfer-Encoding: quoted-printable

test text body

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: text/html; charset="iso-8859-1"
Content-Transfer-Encoding: quoted-printable

<html>
<head>
</head>
<body>
test html body
</body>
</html>

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: text/calendar; charset="utf-8"; method=REQUEST
Content-Transfer-Encoding: base64

QkVHSU46VkNBTEVOREFSClBST0RJRDotLy9Hb29nbGUgSW5jLy9Hb29nbGUgQ2FsZW5kYXIgNzAuOTA1NC8vRU4KVkVSU0lPTjoyLjAKQ0FMU0NBTEU6R1JFR09SSUFOCk1FVEhPRDpSRVFVRVNUCkJFR0lOOlZUSU1FWk9ORQpUWklEOkFtZXJpY2EvTmV3X1lvcmsKWC1MSUMtTE9DQVRJT046QW1lcmljYS9OZXdfWW9yawpCRUdJTjpEQVlMSUdIVApUWk9GRlNFVEZST006LTA1MDAKVFpPRkZTRVRUTzotMDQwMApUWk5BTUU6RURUCkRUU1RBUlQ6MTk3MDAzMDhUMDIwMDAwClJSVUxFOkZSRVE9WUVBUkxZO0JZTU9OVEg9MztCWURBWT0yU1UKRU5EOkRBWUxJR0hUCkJFR0lOOlNUQU5EQVJEClRaT0ZGU0VURlJPTTotMDQwMApUWk9GRlNFVFRPOi0wNTAwClRaTkFNRTpFU1QKRFRTVEFSVDoxOTcwMTEwMVQwMjAwMDAKUlJVTEU6RlJFUT1ZRUFSTFk7QllNT05USD0xMTtCWURBWT0xU1UKRU5EOlNUQU5EQVJECkVORDpWVElNRVpPTkUKQkVHSU46VkVWRU5UCkRUU1RBUlQ7VFpJRD1BbWVyaWNhL05ld19Zb3JrOjIwMjQxMjI2VDE2MDAwMApEVEVORDtUWklEPUFtZXJpY2EvTmV3X1lvcms6MjAyNDEyMjZUMTcwMDAwCkRUU1RBTVA6MjAyNDEyMjZUMjA1MTUxWgpPUkdBTklaRVI7Q049Uml0aGlrUjptYWlsdG86cmFqYXJpdGhpazE3MDNAZ21haWwuY29tClVJRDo3cHRqNmhtbGs3azUzZGUxNnFpdHE1b3MzbUBnb29nbGUuY29tCkFUVEVOREVFO0NVVFlQRT1JTkRJVklEVUFMO1JPTEU9UkVRLVBBUlRJQ0lQQU5UO1BBUlRTVEFUPUFDQ0VQVEVEO1JTVlA9VFJVRQogO0NOPVJpdGhpa1I7WC1OVU0tR1VFU1RTPTA6bWFpbHRvOnJhamFyaXRoaWsxNzAzQGdtYWlsLmNvbQpBVFRFTkRFRTtDVVRZUEU9SU5ESVZJRFVBTDtST0xFPVJFUS1QQVJUSUNJUEFOVDtQQVJUU1RBVD1ORUVEUy1BQ1RJT047UlNWUD0KIFRSVUU7Q049cmFqYS5yaXRoaWtAdWZsLmVkdTtYLU5VTS1HVUVTVFM9MDptYWlsdG86cmFqYS5yaXRoaWtAdWZsLmVkdQpYLUdPT0dMRS1DT05GRVJFTkNFOmh0dHBzOi8vbWVldC5nb29nbGUuY29tL2Fhdi12enp5LWdjegpYLU1JQ1JPU09GVC1DRE8tT1dORVJBUFBUSUQ6LTIwMDM5ODExMDcKQ1JFQVRFRDoyMDI0MTIyNlQyMDUxNTBaCkRFU0NSSVBUSU9OOi06On46fjo6fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fgogOn46fjp+On46fjp+On46fjo6fjp+OjotXG5Kb2luIHdpdGggR29vZ2xlIE1lZXQ6IGh0dHBzOi8vbWVldC5nb29nbGUuY29tL2FhCiB2LXZ6enktZ2N6XG5cbkxlYXJuIG1vcmUgYWJvdXQgTWVldCBhdDogaHR0cHM6Ly9zdXBwb3J0Lmdvb2dsZS5jb20vYS91c2Vycy8KIGFuc3dlci85MjgyNzIwXG5cblBsZWFzZSBkbyBub3QgZWRpdCB0aGlzIHNlY3Rpb24uXG4tOjp+On46On46fjp+On46fjp+On46fgogOn46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46fjp+On46On46fjo6LQpMQVNULU1PRElGSUVEOjIwMjQxMjI2VDIwNTE1MFoKTE9DQVRJT046ClNFUVVFTkNFOjAKU1RBVFVTOkNPTkZJUk1FRApTVU1NQVJZOnRlcyBldmVudApUUkFOU1A6T1BBUVVFCkJFR0lOOlZBTEFSTQpBQ1RJT046RElTUExBWQpERVNDUklQVElPTjpUaGlzIGlzIGFuIGV2ZW50IHJlbWluZGVyClRSSUdHRVI6LVAwRFQwSDMwTTBTCkVORDpWQUxBUk0KRU5EOlZFVkVOVApFTkQ6VkNBTEVOREFS

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_--
`

  return `BEGIN:VCALENDAR
PRODID:-//Cratic//_Scheduler//EN
VERSION:2.0
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
DTSTART;TZID=America/New_York:20241226T191454
DTEND;TZID=America/New_York:20241226T192954
DTSTAMP:20241226T185954Z
ORGANIZER;CN=rithik:mailto:raja.rithik@ufl.edu
UID:22hsu98v8a7l79bj5b9cjk15eb@url.com
ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=raja.rithik@ufl.edu;X-NUM-GUESTS=0:mailto:raja.rithik@ufl.edu
CREATED:20241226T185954Z
DESCRIPTION:event body
LAST-MODIFIED:20241226T185954Z
LOCATION:somewhere
SEQUENCE:0
STATUS:CONFIRMED
SUMMARY:event summary
TRANSP:OPAQUE
END:VEVENT
END:VCALENDAR`

  return `BEGIN:VCALENDAR
PRODID:-//Cratic//_Scheduler//EN
VERSION:2.0
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
DTSTART:${formattedStart}
DTEND:${formattedEnd}
DTSTAMP:${formattedDtStamp}
ORGANIZER;CN=rithik:mailto:raja.rithik@ufl.edu
UID:${"22hsu98v8a7l79bj5b9cjk15eb"}@url.com
ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=raja.rithik@ufl.edu;X-NUM-GUESTS=0:mailto:raja.rithik@ufl.edu
CREATED:${formattedDtStamp}
DESCRIPTION:${"event body"}
LAST-MODIFIED:${formattedDtStamp}
LOCATION:${location}
SEQUENCE:${sequence}
STATUS:CONFIRMED
SUMMARY:${"event summary"}
TRANSP:OPAQUE
END:VEVENT
END:VCALENDAR`

  return `BEGIN:VCALENDAR\n` +
    `PRODID:-//YourApp//YourProduct//EN\n` +
    `VERSION:2.0\n` +
    `CALSCALE:GREGORIAN\n` +
    `METHOD:REQUEST\n` +
    `BEGIN:VTIMEZONE\n` +
    `TZID:${timeZone}\n` +
    `X-LIC-LOCATION:${timeZone}\n` +
    `BEGIN:DAYLIGHT\n` +
    `TZOFFSETFROM:-0500\n` +
    `TZOFFSETTO:-0400\n` +
    `TZNAME:EDT\n` +
    `DTSTART:19700308T020000\n` +
    `RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU\n` +
    `END:DAYLIGHT\n` +
    `BEGIN:STANDARD\n` +
    `TZOFFSETFROM:-0400\n` +
    `TZOFFSETTO:-0500\n` +
    `TZNAME:EST\n` +
    `DTSTART:19701101T020000\n` +
    `RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU\n` +
    `END:STANDARD\n` +
    `END:VTIMEZONE\n` +
    `BEGIN:VEVENT\n` +
    `DTSTART;TZID=${formattedStart}\n` +
    `DTEND;TZID=${formattedEnd}\n` +
    `DTSTAMP:${formattedDtStamp}\n` +
    `ORGANIZER;CN=rithik:mailto:raja.rithik@ufl.edu\n` +
    `UID:${icsUid}\n` +
    `${formattedInvitees}\n` +
    `X-MICROSOFT-CDO-OWNERAPPTID:-894970623\n` +
    `CREATED:${formattedDtStamp}\n` +
    `DESCRIPTION:some description\n` +
    `LAST-MODIFIED:${formattedDtStamp}\n` +
    `LOCATION:${location}\n` +
    `SEQUENCE:${sequence}\n` +
    `STATUS:CONFIRMED\n` +
    `SUMMARY:${eventTitle}\n` +
    `TRANSP:OPAQUE\n` +
    `BEGIN:VALARM\n` +
    `ACTION:DISPLAY\n` +
    `DESCRIPTION:This is an event reminder\n` +
    `TRIGGER:-P0DT0H30M0S\n` +
    `END:VALARM\n` +
    `END:VEVENT\n` +
    `END:VCALENDAR`;
}
