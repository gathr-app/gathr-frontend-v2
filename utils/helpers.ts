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
  return `${part1} ${part2}`.replaceAll(" " ," "); // weird whitespace character for some reason
};

export const getUniversityDomain = (email: string) => email.split("@")[1];

export const createMimeText = (eventTitle: string, description: string, start: Date, end: Date, organizer: IcsParticipant, invitees: IcsParticipant[], location: string, imageUrl: string, iCalUid: string, iCalSequence: number, autoAccept: boolean) => {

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

  const formatUtcDate = (date: Date) => {
    return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  };

  const getTimeZone = () => {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  };

  const escape = (str: string) => str.replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;").replaceAll("\\", "\\\\");

  const timeZone = getTimeZone();
  const now = new Date();
  const formattedInvitees = invitees.map((invitee) =>
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=${autoAccept ? "ACCEPTED" : "NEEDS-ACTION"};RSVP=${autoAccept ? "FALSE" : "TRUE"};CN=${escape(invitee.name)}:mailto:${invitee.email}`
  ).join("\n");
  const formattedRecipients = invitees.map((invitee) => invitee.email).join(", ");

  const icsText = `BEGIN:VCALENDAR
PRODID:-//Marchforth Corporation//Gathr//EN
VERSION:2.0
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VTIMEZONE
TZID:${timeZone}
END:VTIMEZONE
BEGIN:VEVENT
DTSTART:${formatUtcDate(start)}
DTEND:${formatUtcDate(end)}
DTSTAMP:${formatUtcDate(now)}
ORGANIZER;CN=${escape(organizer.name)}:mailto:${organizer.email}
UID:${iCalUid}@getgathr.app
${formattedInvitees}
CREATED:${formatUtcDate(now)}
DESCRIPTION:${escape(description)}
LAST-MODIFIED:${formatUtcDate(now)}
LOCATION:${escape(location)}
SEQUENCE:${iCalSequence}
STATUS:CONFIRMED
SUMMARY:${escape(eventTitle)}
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
Subject: Test Message
Content-Type: multipart/mixed;
	boundary="_004_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_"
MIME-Version: 1.0

--_004_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: multipart/alternative;
	boundary="_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_"

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: text/html; charset="iso-8859-1"
Content-Transfer-Encoding: base64

${Buffer.from(`<!DOCTYPE html>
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
                                <img src="${imageUrl}" alt="Example Image" />
                            </td>
                            <td style="width:50%; padding:10px; vertical-align:middle;">
                                <h2>${organizer.name} - ${eventTitle}</h2>
                                <span style="color: #333;">${formatDate(start, end)}</span>
                                <div style="height: 10px;"></div>
                                <span style="color: #555;">Click on <i>Accept</i> or <i>Decline</i> to let them know if you're coming!</span>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
            <tr>
                <td class="content">
                    <p>${description.replaceAll("\n", "<br>")}</p>
                </td>
            </tr>
            <tr>
                <td class="footer">
                    <p>123 Main Street<br />Main City, USA 00000</p>
                    <p><a href="#">Unsubscribe</a></p>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>`).toString("base64")}

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_
Content-Type: text/calendar; charset="utf-8"; method=REQUEST
Content-Transfer-Encoding: base64

${Buffer.from(foldIcsLines(icsText)).toString("base64")}

--_000_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_--

--_004_TYZPR04MB698173FD002152D5ADB8FB47C8BCATYZPR04MB6981apcp_--
`;
};
