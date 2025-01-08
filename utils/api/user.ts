import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { BasePostExternalProps, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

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

export const addEvent = async (iCalUid: string) => {
  const functions = getFunctions();
  const addEventFunc = httpsCallable(functions, "addEvent");
  try {
    await addEventFunc({ iCalUid });
  } catch (error) {
    handleError(error);
  }
};