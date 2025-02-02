import { getFirestore } from "@react-native-firebase/firestore";
import * as Application from "expo-application"

export const isReviewMode = async (): Promise<boolean> => {
  try {
    const doc = await getFirestore().collection("metadata").doc("reviewVersion").get();
    const appVersion = doc.data()?.reviewVersion;
    // on the server we set the app version currently being reviewed, and set this flag if they match
    // this prevents current users from getting the review mode when a newer version is in review
    return appVersion === Application.nativeApplicationVersion;
  } catch {
    return false;
  }
};