import { getFirestore } from "@react-native-firebase/firestore";
import * as Application from "expo-application"
import { IsFirstAppOpen } from "../helpers";
import { Platform } from "react-native";

export const isReviewMode = async (): Promise<boolean> => {
  const isFirstAppOpen = await IsFirstAppOpen.check();
  if (isFirstAppOpen) {
    const reviewVer = await MetadataHandler.getMetadataItem(`${Platform.OS}ReviewVersion`);
    return reviewVer === Application.nativeApplicationVersion;
  }
  return false;
};

export const shouldForceLatestVersion = async (): Promise<boolean> => {
  const latestVer = await MetadataHandler.getMetadataItem("breakingForceUpdate");
  if (latestVer === "none") return false;
  return latestVer !== Application.nativeApplicationVersion;
};

export class MetadataHandler {
  private static firestore = getFirestore();
  private static metadata: Record<string, string> = {};
  private static hasLoaded = false;

  static getMetadataItem = async (key: string): Promise<string | null> => {
    if (this.hasLoaded) {
      return this.metadata[key] ?? null;
    }
    let doc;
    try {
      doc = await this.firestore.collection("metadata").doc("metadata").get();
    } catch {
      return null;
    }
    const data = doc.data();
    if (data === undefined) {
      return null;
    }
    this.hasLoaded = true;
    this.metadata = data;
    return data[key];
  }
}