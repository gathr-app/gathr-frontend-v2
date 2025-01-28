import { getFirestore } from "@react-native-firebase/firestore";
import { IgGathrPostData, IgProfileCacheItem } from "./interfaces";

export class InstagramProfileCache {
  static cache: { [key: string]: IgProfileCacheItem } = {}
  private static makePfpUrl = (igId: string) => `https://firebasestorage.googleapis.com/v0/b/gathr-v2-3afca.appspot.com/o/profilePics%2F${igId}?alt=media`;
  private static userEmail: string | null = null;

  static setEmail(email: string) {
    this.userEmail = email;
  };

  static async getProfileById(igId: string, forceRefresh: boolean = false): Promise<IgProfileCacheItem> {
    if (this.userEmail === null) throw new Error("Email not initialized");
    if (!forceRefresh && this.cache.hasOwnProperty(igId)) {
      return this.cache[igId];
    }
    const firestore = getFirestore();
    const [profileDoc, memberSnapshot] = await Promise.all([
      firestore.collection("igProfileMappings").doc(igId).get(),
      firestore.collection("memberMappings")
        .where("by", "==", this.userEmail)
        .where("on", "==", igId).get()
    ]);
    if (memberSnapshot.docs.length > 1) throw new Error(`Inconsistent member mapping length ${memberSnapshot.docs.length}`);
    const res = {
      memberCount: 0,
      majors: [],
      tags: [], // above 3 properties need to be defaulted as not set server side on first sign in
      ...profileDoc.data() as Partial<IgProfileCacheItem>,
      profilePicUrl: this.makePfpUrl(igId),
      isMember: !memberSnapshot.empty
    } as IgProfileCacheItem;
    this.cache[igId] = res;
    return res;
  };
};

export class InstagramMemberListCache {
  static cache: string[] | null = null;
  static igId: string | null = null;

  static setIgId(igId: string) {
    this.igId = igId;
  };

  static async getMemberList(): Promise<string[]> {
    if (this.igId === null) throw new Error("ID not initialized");
    if (this.cache !== null) return this.cache;
    const memberDoc = await getFirestore().collection("memberLists").doc(this.igId).get();
    const memberList = memberDoc.data()?.memberList;
    if (!Array.isArray(memberList)) {
      throw new Error("Received invalid value for member list");
    }
    this.cache = memberList;
    return memberList;
  }
};

export class PostInteractionManager {
  static calendarAdds: Set<string> = new Set();
  static getInitCalendarAddState = (iCalUid: string, otherAttendees: string[], email: string): boolean => {
    if (this.calendarAdds.has(iCalUid)) return true;
    if (otherAttendees.includes(email)) {
      this.calendarAdds.add(iCalUid);
      return true;
    }
    return false;
  }
}

export class GlobalData {
  static writePostFlag: "create" | "update" | "delete" | null = null;
  static postData: IgGathrPostData | null = null;
  static isReview = false;
};