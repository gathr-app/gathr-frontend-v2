import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { attendanceStatusFromAttendanceItem, handleError } from "./helpers";
import { AttendanceItem, AttendanceStatus, ProfileCacheItem } from "./interfaces";
import { PROJECT_DETAILS } from "./constants";

export class ProfileCache {
  static cache: { [key: string]: ProfileCacheItem } = {}
  private static makePfpUrl = (orgId: string) => `https://firebasestorage.googleapis.com/v0/b/${PROJECT_DETAILS.storageBucket}/o/profilePics%2F${orgId}?alt=media`;
  private static userEmail: string | null = null;

  static setEmail(email: string) {
    this.userEmail = email;
  };

  static clear() {
    this.cache = {};
  }

  static updateItem(orgId: string, item: ProfileCacheItem) {
    this.cache[orgId] = item;
  }

  static async getProfileById(orgId: string, forceRefresh: boolean = false): Promise<ProfileCacheItem | null> {
    try {
      if (this.userEmail === null) throw new Error("Email not initialized");
      if (!forceRefresh && this.cache.hasOwnProperty(orgId)) {
        return this.cache[orgId];
      }
      const firestore = getFirestore();
      const [profileDoc, memberSnapshot] = await Promise.all([
        firestore.collection("profileMappings").doc(orgId).get(),
        firestore.collection("memberMappings")
          .where("by", "==", this.userEmail)
          .where("on", "==", orgId).get()
      ]);
      if (memberSnapshot.docs.length > 1) throw new Error(`Inconsistent member mapping length ${memberSnapshot.docs.length}`);
      if (!profileDoc.exists) throw new Error("Profile does not exist");
      const res = {
        ...profileDoc.data() as Partial<ProfileCacheItem>,
        profilePicUrl: this.makePfpUrl(orgId),
        isMember: !memberSnapshot.empty
      } as ProfileCacheItem;
      this.cache[orgId] = res;
      return res;
    } catch (error) {
      handleError(error);
      return null;
    }
  };

  static async getProfilesByIds(orgIds: string[]): Promise<ProfileCacheItem[] | null> {
    try {
      if (orgIds.length === 0) return [];
      if (this.userEmail === null) throw new Error("Email not initialized");
      if (orgIds.length > 30) throw new Error("Search query too long");
      const joinedIds = new Set<string>();
      const profilePartialMappings: { [key: string]: Partial<ProfileCacheItem> } = {};
      const nonCachedIds = orgIds.filter((orgId) => !this.cache.hasOwnProperty(orgId));
      const firestore = getFirestore();
      if (nonCachedIds.length > 0) {
        const [profileSnapshot, memberSnapshot] = await Promise.all([
          firestore.collection("profileMappings")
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
          profilePartialMappings[doc.id] = doc.data() as Partial<ProfileCacheItem>;
        });
      }
      return orgIds.map((orgId) => {
        if (this.cache.hasOwnProperty(orgId)) {
          return this.cache[orgId];
        } else {
          const cacheItem = {
            ...profilePartialMappings[orgId],
            profilePicUrl: this.makePfpUrl(orgId),
            isMember: joinedIds.has(orgId),
          } as ProfileCacheItem;
          this.cache[orgId] = cacheItem;
          return cacheItem;
        }
      });
    } catch (error) {
      handleError(error);
      return null;
    }
  }

  static async getProfilesBySnapshot(snapshot: FirebaseFirestoreTypes.QuerySnapshot): Promise<ProfileCacheItem[] | null> {
    try {
      if (snapshot.empty) return [];
      if (this.userEmail === null) throw new Error("Email not initialized");
      const joinedIds = new Set<string>();
      const profilePartialMappings: { [key: string]: Partial<ProfileCacheItem> } = {};
      const nonCachedData = snapshot.docs.filter((doc) => !this.cache.hasOwnProperty(doc.id));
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
          profilePartialMappings[doc.id] = doc.data() as Partial<ProfileCacheItem>;
        });
      }
      return snapshot.docs.map((doc) => {
        const orgId = doc.id;
        if (this.cache.hasOwnProperty(orgId)) {
          return this.cache[orgId];
        } else {
          const cacheItem = {
            ...profilePartialMappings[orgId],
            profilePicUrl: this.makePfpUrl(orgId),
            isMember: joinedIds.has(orgId),
          } as ProfileCacheItem;
          this.cache[orgId] = cacheItem;
          return cacheItem;
        }
      });
    } catch (error) {
      handleError(error);
      return null;
    }
  }
};

export class MemberListCache {
  static cache: Record<string, string[]> = {};
  static orgId: string | null = null;

  static setCredentials(orgId: string) {
    this.orgId = orgId;
  };

  static async getMemberList(overrideOrgId?: string): Promise<string[]> {
    if (overrideOrgId === undefined && this.orgId === null) throw new Error("ID not initialized");
    const targetOrgId = overrideOrgId ?? this.orgId!;
    if (this.cache.hasOwnProperty(targetOrgId)) {
      return this.cache[targetOrgId];
    };
    const memberDoc = await getFirestore().collection("memberLists").doc(targetOrgId).get();
    const memberList = memberDoc.data()?.memberList;
    if (!Array.isArray(memberList)) {
      throw new Error("Received invalid value for member list");
    }
    this.cache[targetOrgId] = memberList;
    return memberList;
  }
};

export class AttendanceCache {
  private static firestore = getFirestore();
  static attendances: { [key: string]: AttendanceItem } = {};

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
  };

  static getAttendanceStatusForEmail = async (id: string, email: string, forceRefresh?: boolean): Promise<AttendanceStatus | null> => {
    try {
      const attendanceItem = await this.fetchAttendanceItem(id, forceRefresh);
      return attendanceStatusFromAttendanceItem(email, attendanceItem);
    } catch {
      return null;
    }
  };

  static setAttendanceCacheForEmail = async (id: string, email: string, newStatus: AttendanceStatus) => {
    const attendanceStatus = await this.getAttendanceStatusForEmail(id, email);
    if (attendanceStatus === null || newStatus === "notInvited") {
      return;
    }
    if (attendanceStatus !== "notInvited") {
      this.attendances[id][attendanceStatus] = this.attendances[id][attendanceStatus].filter((item) => item !== email);
    }
    this.attendances[id][newStatus].push(email);
  };
};
