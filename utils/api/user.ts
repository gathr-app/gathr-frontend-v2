import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { handleError } from "../helpers";
import { AttendanceStatus } from "../interfaces";

export const createUser = async (): Promise<boolean> => {
  const functions = getFunctions();
  const createUserFunc = httpsCallable(functions, "createUser");
  try {
    await createUserFunc();
    return true;
  } catch {
    return false; // fail expected if already exists
  }
};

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

export const addEvent = async (docId: string, newAttendanceStatus: AttendanceStatus): Promise<boolean> => {
  const functions = getFunctions();
  const addEventFunc = httpsCallable(functions, "addEvent");
  try {
    const res = await addEventFunc({ docId, rsvpMode: newAttendanceStatus });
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