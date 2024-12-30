import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";
import * as ics from "ics";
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

export const sendInviteEmail = async (tok: string | null, title: string, description: string | null, recipients: IcsParticipant[], startDate: Date, endDate: Date, location: string, imageUrl: string, iCalUid: string, iCalSequence: number, autoAccept: boolean) => {
  try {
    const now = new Date();
    const mimeText = createMimeText(
      title,
      description ?? "",
      startDate,
      endDate,
      { name: "Gathr Events", email: "rajarithik1703@gmail.com" },//{ name: "Gathr Events", email: "gathr-events@proxiedmail.com" },
      recipients,
      location,
      imageUrl,
      iCalUid,
      iCalSequence,
      autoAccept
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
      throw new Error((await resp.json())?.error?.message ?? "Failed to send invite")
    }
  } catch (err) {
    handleError(err);
  }
}