import { FieldPath, FieldValue, FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { AttendanceItem, AttendanceStatus, IgGathrPostData, IgProfileCacheItem, ShowedUpItem } from "./interfaces";
import { attendanceStatusFromAttendanceItem, handleError } from "./helpers";

export class InstagramProfileCache {
  static cache: { [key: string]: IgProfileCacheItem } = {}
  private static makePfpUrl = (igId: string) => `https://firebasestorage.googleapis.com/v0/b/gathr-v2-3afca.appspot.com/o/profilePics%2F${igId}?alt=media`;
  private static userEmail: string | null = null;

  static setEmail(email: string) {
    this.userEmail = email;
  };

  static clear() {
    this.cache = {};
  }

  static updateItem(igIg: string, item: IgProfileCacheItem) {
    this.cache[igIg] = item;
  }

  static async getProfileById(igId: string, forceRefresh: boolean = false): Promise<IgProfileCacheItem | null> {
    try {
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
      if (!profileDoc.exists) throw new Error("Profile does not exist");
      const res = {
        ...profileDoc.data() as Partial<IgProfileCacheItem>,
        profilePicUrl: this.makePfpUrl(igId),
        isMember: !memberSnapshot.empty
      } as IgProfileCacheItem;
      this.cache[igId] = res;
      return res;
    } catch (error) {
      handleError(error);
      return null;
    }
  };

  static async getProfilesByIds(igIds: string[]): Promise<IgProfileCacheItem[] | null> {
    try {
      if (igIds.length === 0) return [];
      if (this.userEmail === null) throw new Error("Email not initialized");
      if (igIds.length > 30) throw new Error("Search query too long");
      const joinedIds = new Set<string>();
      const igProfilePartialMappings: { [key: string]: Partial<IgProfileCacheItem> } = {};
      const nonCachedIds = igIds.filter((igId) => !this.cache.hasOwnProperty(igId));
      const firestore = getFirestore();
      if (nonCachedIds.length > 0) {
        const [profileSnapshot, memberSnapshot] = await Promise.all([
          firestore.collection("igProfileMappings")
            .where("__name__", "in", nonCachedIds)
            .get(),
          firestore.collection("memberMappings")
            .where("by", "==", this.userEmail)
            .where("on", "in", nonCachedIds)
            .get()
        ]);
        if (memberSnapshot.docs.length > nonCachedIds.length) throw new Error(`Inconsistent member mapping length ${memberSnapshot.docs.length}`);
        if (profileSnapshot.docs.length !== new Set(nonCachedIds).size) throw new Error("At least one profile does not exist");
        memberSnapshot.docs.forEach((doc) => { joinedIds.add(doc.data().on); });
        profileSnapshot.docs.forEach((doc) => {
          igProfilePartialMappings[doc.id] = doc.data() as Partial<IgProfileCacheItem>;
        });
      }
      return igIds.map((igId) => {
        if (this.cache.hasOwnProperty(igId)) {
          return this.cache[igId];
        } else {
          const cacheItem = {
            ...igProfilePartialMappings[igId],
            profilePicUrl: this.makePfpUrl(igId),
            isMember: joinedIds.has(igId),
          } as IgProfileCacheItem;
          this.cache[igId] = cacheItem;
          return cacheItem;
        }
      });
    } catch (error) {
      handleError(error);
      return null;
    }
  }

  static async getProfilesBySnapshot(snapshot: FirebaseFirestoreTypes.QuerySnapshot): Promise<IgProfileCacheItem[] | null> {
    try {

      if (snapshot.empty) return [];
      if (this.userEmail === null) throw new Error("Email not initialized");
      const joinedIds = new Set<string>();
      const igProfilePartialMappings: { [key: string]: Partial<IgProfileCacheItem> } = {};
      const nonCachedData = snapshot.docs.filter((doc) => !this.cache.hasOwnProperty(doc.data().igId));
      const nonCachedIds = snapshot.docs.map((doc) => doc.id).filter((id) => !this.cache.hasOwnProperty(id));
      const firestore = getFirestore();
      if (nonCachedData.length > 0) {
        const memberSnapshot = await firestore.collection("memberMappings")
          .where("by", "==", this.userEmail)
          .where("on", "in", nonCachedIds)
          .get();
        if (memberSnapshot.docs.length > nonCachedIds.length) throw new Error(`Inconsistent member mapping length ${memberSnapshot.docs.length}`);
        memberSnapshot.docs.forEach((doc) => { joinedIds.add(doc.data().on); });
        nonCachedData.forEach((doc) => {
          igProfilePartialMappings[doc.id] = doc.data() as Partial<IgProfileCacheItem>;
        });
      }
      return snapshot.docs.map((doc) => {
        const igId = doc.id;
        if (this.cache.hasOwnProperty(igId)) {
          return this.cache[igId];
        } else {
          const cacheItem = {
            ...igProfilePartialMappings[igId],
            profilePicUrl: this.makePfpUrl(igId),
            isMember: joinedIds.has(igId),
          } as IgProfileCacheItem;
          this.cache[igId] = cacheItem;
          return cacheItem;
        }
      });
    } catch (error) {
      handleError(error);
      return null;
    }
  }
};

export class InstagramMemberListCache {
  static cache: Record<string, string[]> = {};
  static igId: string | null = null;

  static setIgId(igId: string) {
    this.igId = igId;
  };

  static async getMemberList(overrideIgId?: string): Promise<string[]> {
    if (overrideIgId === undefined && this.igId === null) throw new Error("ID not initialized");
    const targetIgId = overrideIgId ?? this.igId!;
    if (this.cache.hasOwnProperty(targetIgId)) {
      return this.cache[targetIgId];
    };
    const memberDoc = await getFirestore().collection("memberLists").doc(targetIgId).get();
    const memberList = memberDoc.data()?.memberList;
    if (!Array.isArray(memberList)) {
      throw new Error("Received invalid value for member list");
    }
    this.cache[targetIgId] = memberList;
    return memberList;
  }
};

export class AttendanceCache {
  private static firestore = getFirestore();
  static attendances: { [key: string]: AttendanceItem } = {};
  static showedUp: { [key: string]: ShowedUpItem[] } = {};

  static fetchAttendanceItem = async (id: string, forceRefresh?: boolean) => {
    if (!forceRefresh && this.attendances.hasOwnProperty(id)) {
      return this.attendances[id];
    }
    const doc = await this.firestore.collection("attendances").doc(id).get();
    const data = doc.data();
    if (data === undefined) throw new Error("Failed to retrieve attendance data")
    const attendanceItem = data as AttendanceItem;
    this.attendances[id] = attendanceItem;
    return attendanceItem;
  }

  static getAttendanceStatusForEmail = async (id: string, email: string, forceRefresh?: boolean): Promise<AttendanceStatus | null> => {
    try {
      const attendanceItem = await this.fetchAttendanceItem(id, forceRefresh);
      return attendanceStatusFromAttendanceItem(email, attendanceItem);
    } catch {
      return null;
    }
  }

  static setAttendanceCacheForEmail = async (id: string, email: string, newStatus: AttendanceStatus) => {
    const attendanceStatus = await this.getAttendanceStatusForEmail(id, email);
    if (attendanceStatus === null || newStatus === "notInvited") {
      return;
    }
    if (attendanceStatus !== "notInvited") {
      this.attendances[id][attendanceStatus] = this.attendances[id][attendanceStatus].filter((item) => item !== email);
    }
    this.attendances[id][newStatus].push(email);
  }

  static getShowedUp = async (formId: string, forceRefresh?: boolean): Promise<ShowedUpItem[] | null> => {
    try {
      if (!forceRefresh && this.showedUp.hasOwnProperty(formId)) {
        return this.showedUp[formId];
      }
      const snapshot = await this.firestore
        .collection("formResponses")
        .where("formId", "==", formId)
        .orderBy("createdAt", "desc")
        .get();
      const resp: ShowedUpItem[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        const formData: ShowedUpItem = {
          email: data.email,
          timestamp: data.createdAt,
          name: data.name,
        };
        if (data.additionalData) {
          formData.additionalData = data.additionalData;
        }
        return formData;
      });
      this.showedUp[formId] = resp;
      return resp;
    } catch (error) {
      handleError(error);
      return null;
    }
   }
};