import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { AttendanceStatus, BasePostExternalProps, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

export const uploadFcm = async (tok: string): Promise<boolean> => {
  const functions = getFunctions();
  const uploadFcmFunc = httpsCallable(functions, "uploadFcm");
  try {
    await uploadFcmFunc({ tok });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const onboardUser = async (major: string, gradYear: string, tags: string[]): Promise<boolean> => {
  const functions = getFunctions();
  const onboardUserFunc = httpsCallable(functions, "onboardUser");
  try {
    await onboardUserFunc({ major, gradYear, tags });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const joinLeaveOrg = async (isJoining: boolean, on: string): Promise<boolean> => {
  const functions = getFunctions();
  const joinLeaveOrgFunc = httpsCallable(functions, isJoining ? "joinOrg" : "leaveOrg");
  try {
    await joinLeaveOrgFunc({ on });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const addEvent = async (iCalUid: string, azureTok: string, startDate: number, endDate: number): Promise<boolean> => {
  const functions = getFunctions();
  const addEventFunc = httpsCallable(functions, "addEvent");
  try {
    const res = await addEventFunc({ iCalUid, azureTok, startDate, endDate });
    return res.data as boolean;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const rsvpEvent = async (id: string, docId: string, tok: string, rsvpStatus: AttendanceStatus): Promise<boolean> => {
  try {
    const urlSlug =
      rsvpStatus === "accepted" ? "accept" :
        rsvpStatus === "declined" ? "decline" :
          rsvpStatus === "tentative" ? "tentativelyAccept" : null;
    if (urlSlug === null) {
      throw new Error("Invalid attendance status");
    }
    const p1 = id === "__bypass__" ? Promise.resolve() : new Promise<void>((res) => {
      fetch(`https://graph.microsoft.com/v1.0/me/events/${id}/${urlSlug}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tok}`,
          "Content-Type": "application/json",
        },
      }).then((response) => {
        if (!response.ok) {
          throw new Error("Failed to send attendance status. Please try again later.");
        }
        res();
      });
    });
    const p2 = httpsCallable(getFunctions(), "rsvpManual")({ docId, rsvpStatus });
    await Promise.all([p1, p2]);
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const deleteUser = async (): Promise<boolean> => {
  const functions = getFunctions();
  const deleteUserFunc = httpsCallable(functions, "deleteUser");
  try {
    await deleteUserFunc();
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};