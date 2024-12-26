import { getItemAsync, setItemAsync } from "expo-secure-store";
import { refreshAsync, fetchDiscoveryAsync } from "expo-auth-session";
import { azure } from "@/utils/constants";
import { TokenResponse } from "expo-auth-session";
import * as ics from "ics";
import { createICSFile, handleError } from "../helpers";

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

export const sendInviteEmail = async (tok: string | null) => {
  try {
    // if (tok === null) throw new Error("Missing token");
    // const icsEvent = ics.createEvent({
    //   title: "test event",
    //   start: [2024, 12, 26, 14, 0],
    //   end: [2024, 12, 26, 14, 30],
    //   method: "REQUEST",
    //   attendees: [
    //     {
    //       name: "rithik",
    //       email: "raja.rithik@ufl.edu",
    //       rsvp: true,
    //       role: "REQ-PARTICIPANT",
    //     }
    //   ],
    //   uid: "1234",
    // })
    // if (icsEvent.value === undefined || icsEvent.value === null) {
    //   console.log(icsEvent.error?.stack)
    //   throw icsEvent.error ?? new Error("Unknown ICS error");
    // }
    // console.log(icsEvent.value)
    const now = new Date();
    const icsString = createICSFile(
      "test event",
      new Date(now.getTime() + 15 * 60 * 1000),
      new Date(now.getTime() + 30 * 60 * 1000),
      { name: "rithik", email: "raja.rithik@ufl.edu" },
      [{ name: "rithik", email: "raja.rithik@ufl.edu" }],
      "somewhere",
      "22hsu98v8a7l79bj5b9cjk15eb@getgathr.app",
      0
    );
    console.log(icsString);
    const resp = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`,
        "Content-Type": "text/plain",
      },
      body: Buffer.from(icsString).toString("base64"),
    });
    console.log(await resp.json())
    console.log("done")
  } catch (err) {
    handleError(err);
  }
}