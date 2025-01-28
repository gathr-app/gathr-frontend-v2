import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";
import { createMimeText, handleError } from "../helpers";
import { IcsParticipant } from "../interfaces";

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

export const sendInviteEmail = async (method: "create" | "update" | "delete" | "send_yourself", tok: string | null, orgName: string, igId: string, title: string, description: string | null, recipients: string[], startDate: Date, endDate: Date, location: string, imageUrl: string, iCalUid: string, iCalSequence: number, otherAttendees: string[], updateMessage: string) => {
  try {
    const allRecipients = [...new Set([...recipients, ...otherAttendees])];
    if (allRecipients.length === 0) return;
    const mimeText = createMimeText(
      method,
      igId,
      title,
      description ?? "",
      startDate,
      endDate,
      { name: orgName, email: "gathr-events@proxiedmail.com" },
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
  } catch (err) {
    handleError(err);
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
          subject: `${title} - Attendance`,
          toRecipients: [
            {
              "emailAddress": {
                "address": email,
              },
            },
          ],
          attachments: [
            {
              "@odata.type": "#microsoft.graph.fileAttachment",
              "name": `${title.toLowerCase().replaceAll(" ", "-")}.csv`,
              "contentType": "text/csv",
              "contentBytes": Buffer.from(csvContent).toString("base64"),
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