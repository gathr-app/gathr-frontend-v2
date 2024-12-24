import { getFirestore } from "@react-native-firebase/firestore";
import { IgProfileCacheItem } from "./interfaces";

export class InstagramProfileCache {
  static cache: { [key: string]: IgProfileCacheItem } = {}
  private static makePfpUrl = (igId: string) => `https://firebasestorage.googleapis.com/v0/b/gathr-v2-3afca.appspot.com/o/profilePics%2F${igId}?alt=media`;

  static async getProfileById(igId: string): Promise<IgProfileCacheItem> {
    if (this.cache.hasOwnProperty(igId)) {
      return this.cache[igId];
    }
    const doc = await getFirestore().collection("igProfileMappings").doc(igId).get();
    const res = {
      ...doc.data(),
      profilePicUrl: this.makePfpUrl(igId),
    } as IgProfileCacheItem;
    this.cache[igId] = res;
    return res;
  }
}