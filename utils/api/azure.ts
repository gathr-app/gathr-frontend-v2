import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure, INVITE_SENDER_ADDRESS } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";
import { createMimeText, handleError } from "../helpers";
import { IcsParticipant } from "../interfaces";
import { getFirestore } from "@react-native-firebase/firestore";
import { AttendanceCache } from "../cache";
const qrcode = require("qrcode-generator");

export const refreshAzureToken: () => Promise<TokenResponse | null> = async () => {

  try {
    const discovery = await fetchDiscoveryAsync("https://login.microsoftonline.com/common/v2.0");
    const refreshToken = await getItemAsync("azureRefreshToken");
    if (!refreshToken || !discovery) {
      return null;
    }
    const newTokenResponse = await refreshAsync(
      {
        clientId: azure.CLIENT_ID,
        refreshToken,
      },
      discovery
    );
    if (newTokenResponse.refreshToken && newTokenResponse.accessToken) {
      await setItemAsync("azureRefreshToken", newTokenResponse.refreshToken);
      return newTokenResponse;
    } else {
      return null;
    }
  } catch (error) {
    return null;
  }
};

export const sendInviteEmail = async (method: "create" | "update" | "delete" | "send_yourself", tok: string | null, orgName: string, igId: string, title: string, description: string | null, startDate: Date, endDate: Date, location: string, imageUrl: string, iCalUid: string, iCalSequence: number, updateMessage: string, overrideRecipients?: string[]): Promise<boolean> => {
  try {
    let allRecipients: string[] = [];
    if (overrideRecipients === undefined) {
      const attendanceData = await AttendanceCache.fetchAttendanceItem(iCalUid, true);
      allRecipients.push(...attendanceData.accepted);
      allRecipients.push(...attendanceData.tentative);
      allRecipients.push(...attendanceData.notResponded); // note, we do not message declined people
    } else {
      allRecipients.push(...overrideRecipients);
    }
    if (allRecipients.length === 0) return true;
    const mimeText = createMimeText(
      method,
      igId,
      title,
      description ?? "",
      startDate,
      endDate,
      { name: orgName, email: INVITE_SENDER_ADDRESS.address },
      allRecipients,
      location,
      imageUrl,
      iCalUid,
      iCalSequence,
      updateMessage
    );
    const resp = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`,
        "Content-Type": "text/plain",
      },
      body: Buffer.from(mimeText).toString("base64"),
    });
    if (!resp.ok) {
      throw new Error((await resp.json())?.error?.message ?? "Failed to send invite");
    }
    return true;
  } catch (err) {
    handleError(err);
    return false;
  }
};

export const sendAnalyticsMail = async (tok: string, title: string, email: string, csvContent: string): Promise<boolean> => {
  try {
    const resp = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject: `${title} - Event Created`,
          toRecipients: [
            {
              emailAddress: {
                address: email,
              },
            },
          ],
          attachments: [
            {
              "@odata.type": "#microsoft.graph.fileAttachment",
              name: `${title.toLowerCase().replaceAll(" ", "-")}.csv`,
              contentType: "text/csv; charset=utf-8",
              contentBytes: Buffer.from("\uFEFF" + csvContent).toString("base64"), // byte order mark uFEFF prevents whitespace from getting garbled
            },
          ],
        },
      }),
    });
    if (!resp.ok) {
      throw new Error((await resp.json())?.error?.message ?? "Failed to send data");
    }
    return true;
  } catch (err) {
    handleError(err);
    return false;
  }
};

export const sendAttendanceFormMail = async (tok: string | null, email: string, formId: string, title: string): Promise<boolean> => {
  const gathrFormUrl = `https://getgathr.app/app/home?formId=${formId}`
  const googleFormUrl = `https://docs.google.com/forms/d/${formId}/viewform`;
  const qr = qrcode(6, "M"); // code type 6 with medium correction fits the URL
  qr.addData(gathrFormUrl);
  qr.make();
  const pngData = qr.createDataURL(8, 16).replace("image/gif", "image/png"); // cell size 8 with padding 16
  try {
    const resp = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject: `${title} - Attendance`,
          toRecipients: [
            {
              emailAddress: {
                address: email,
              },
            },
          ],
          body: {
            contentType: "HTML",
            content: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
  <!-- QR Code -->
  <img src="${pngData}" alt="QR Code" style="max-width: 100%; height: auto; margin-right: auto; margin-left: auto; display: block;" />

  <!-- Event Created Confirmation -->
  <h2 style="margin-top: 20px;">${title} - Event Successfully Created</h2>

  <!-- QR Code Explanation -->
  <p>The QR code above can be used to test the auto-filling attendance form. It has also been sent as an attachment for your convenience.</p>

  <!-- Attendance Form Link -->
  <p>
    You can access the attendance form at:<br>
    <a href="${gathrFormUrl}" target="_blank" style="color: #007bff; text-decoration: none;">${gathrFormUrl}</a>
  </p>
  <p>This link resolves to the same QR code, so you may also generate your own QR code using it.</p>

  <!-- Google Form Link with Warning -->
  <p>
    If you need to view attendance responses directly, you can access the underlying Google Form at:<br>
    <a href="${googleFormUrl}" target="_blank" style="color: #007bff; text-decoration: none;">${googleFormUrl}</a>
  </p>
  <p><strong>Important:</strong> Do not provide the raw Google Form link to attendees, as it will not autofill their name and email. Please use the Gathr attendance form link above to ensure autofill functionality.</p>

  <!-- Tracking Attendance in the App -->
  <p>
    You can track attendance and RSVPs under the <strong>Create</strong> tab in the Gathr app. <br>
    For a complete overview of attendance across all your events, visit the <strong>Settings</strong> tab.
  </p>
</div>
            `
          },
          // attachments: [
          //   {
          //     "@odata.type": "#microsoft.graph.fileAttachment",
          //     name: `${title.toLowerCase().replaceAll(" ", "-")}.png`,
          //     contentType: "image/png",
          //     contentBytes: pngData, // avoid data:image/png;base64 prefix before actual data
          //   },
          // ],
        },
      }),
    });
    if (!resp.ok) {
      throw new Error((await resp.json())?.error?.message ?? "Failed to send data");
    }
    return true;
  } catch (err) {
    handleError(err);
    return false;
  }
};

export const toggleMailRule = async (tok: string, enable: boolean) : Promise<boolean> => {
  try {
    // Fetch all rules
    let rulesResponse = await fetch(`https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messageRules`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${tok}`,
        "Content-Type": "application/json"
      }
    });

    let rulesData = await rulesResponse.json();
    let existingRule = rulesData.value.find((rule: any) => rule.displayName === "Move Event Invites");

    if (existingRule) {
      // Update the rule's isEnabled status
      await fetch(`https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messageRules/${existingRule.id}`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${tok}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ isEnabled: enable })
      });
    } else {
      throw new Error("Could not find Message Rule");
    }
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};