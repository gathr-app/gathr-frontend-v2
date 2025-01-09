import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { BasePostExternalProps, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

export const updateOrg = async (majors: string[], tags: string[]): Promise<boolean> => {
  const functions = getFunctions();
  const updateOrgFunc = httpsCallable(functions, "updateOrg");
  try {
    await updateOrgFunc({ majors, tags });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};