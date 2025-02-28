import { getFirestore } from "@react-native-firebase/firestore";
import * as Application from "expo-application"

// export const isReviewMode = async (): Promise<boolean> => (await MetadataHandler.getMetadataItem("reviewVersion")) === Application.nativeApplicationVersion;
export const isReviewMode = async (): Promise<boolean> => (await MetadataHandler.getMetadataItem("reviewVersion")) !== "none";

export class MetadataHandler {
  private static firestore = getFirestore();
  private static metadata: {[key: string]: string} = {};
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