import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { handleError } from "./helpers";
import { GathrPostOccurrence, ProfileCacheItem, RsvpMapping, RsvpStatus, UserRsvpStatusMap } from "./interfaces";
import { PROJECT_DETAILS } from "./constants";
import * as VideoThumbnails from "expo-video-thumbnails";

export class ProfileCache {
  static cache: { [key: string]: ProfileCacheItem } = {}
  static makePfpUrl = (orgId: string, forceCacheUpdate: boolean = false) => `https://firebasestorage.googleapis.com/v0/b/${PROJECT_DETAILS.storageBucket}/o/profilePics%2F${orgId}?alt=media&t=${forceCacheUpdate ? Date.now() : Math.floor(Date.now() / (1000 * 60 * 60 * 24))}`; // the `t` parameter forces a disk cache refresh in expo-image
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

  static async getProfileById(orgId: string, forceRefresh: boolean = false): Promise<ProfileCacheItem> {
    if (this.userEmail === null) throw new Error("Email not initialized");
    if (!forceRefresh && Object.hasOwn(this.cache, orgId)) {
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
    if (!profileDoc.exists()) throw new Error("Profile does not exist");
    const res = {
      ...profileDoc.data() as Partial<ProfileCacheItem>,
      profilePicUrl: this.makePfpUrl(orgId),
      isMember: !memberSnapshot.empty
    } as ProfileCacheItem;
    this.cache[orgId] = res;
    return res;
  };

  static async getProfilesByIds(orgIds: string[]): Promise<ProfileCacheItem[]> {
    if (orgIds.length === 0) return [];
    if (this.userEmail === null) throw new Error("Email not initialized");
    if (orgIds.length > 30) throw new Error("Search query too long");
    const joinedIds = new Set<string>();
    const profilePartialMappings: { [key: string]: Partial<ProfileCacheItem> } = {};
    const nonCachedIds = orgIds.filter((orgId) => !Object.hasOwn(this.cache, orgId));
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
      if (Object.hasOwn(this.cache, orgId)) {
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
  }

  static async getProfilesBySnapshot(snapshot: FirebaseFirestoreTypes.QuerySnapshot): Promise<ProfileCacheItem[]> {
    if (snapshot.empty) return [];
    if (this.userEmail === null) throw new Error("Email not initialized");
    const joinedIds = new Set<string>();
    const profilePartialMappings: { [key: string]: Partial<ProfileCacheItem> } = {};
    const nonCachedData = snapshot.docs.filter((doc) => !Object.hasOwn(this.cache, doc.id));
    const nonCachedIds = snapshot.docs.map((doc) => doc.id).filter((id) => !Object.hasOwn(this.cache, id));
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
      if (Object.hasOwn(this.cache, orgId)) {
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
  }
};

export class MemberListCache {
  static cache: Record<string, string[]> = {};
  static orgId: string | null = null;

  static setCredentials(orgId: string) {
    this.orgId = orgId;
  };

  static async getMemberList(overrideOrgId?: string, forceRefresh?: boolean): Promise<string[]> {
    if (overrideOrgId === undefined && this.orgId === null) throw new Error("ID not initialized");
    const targetOrgId = overrideOrgId ?? this.orgId!;
    if (!forceRefresh && Object.hasOwn(this.cache, targetOrgId)) {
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

export class RsvpCache {
  private static firestore = getFirestore();
  private static userEmail: string | null = null;
  static rsvps: Record<string, ["full" | "user", RsvpMapping[]]> = {};

  static setEmail(email: string) {
    this.userEmail = email;
  };

  static getFullRsvpMappings = async (postId: string, forceRefresh?: boolean) => {
    if (!forceRefresh && Object.hasOwn(this.rsvps, postId) && this.rsvps[postId][0] === "full") {
      return this.rsvps[postId][1];
    }
    const snap = await this.firestore.collection("rsvpMappings").where("on", "==", postId).get();
    const rsvpMappings = snap.docs.map((r) => r.data() as RsvpMapping);
    this.rsvps[postId] = ["full", rsvpMappings];
    return rsvpMappings;
  };

  static getUserRsvpMappings = async (postId: string, forceRefresh?: boolean) => {
    if (this.userEmail === null) throw new Error("Email not initialized");
    if (!forceRefresh && Object.hasOwn(this.rsvps, postId)) {
      if (this.rsvps[postId][0] === "full") {
        return this.rsvps[postId][1].filter((r) => r.by === this.userEmail);
      } else {
        return this.rsvps[postId][1];
      }
    }
    const snap = await this.firestore.collection("rsvpMappings").where("on", "==", postId).where("by", "==", this.userEmail).get();
    const rsvpMappings = snap.docs.map((r) => r.data() as RsvpMapping);
    this.rsvps[postId] = ["user", rsvpMappings];
    return rsvpMappings;
  };

  static getUserRsvpMapping = async (postId: string, occurrenceId: number, forceRefresh?: boolean): Promise<RsvpMapping | "none"> => {
    const mappings = await this.getUserRsvpMappings(postId, forceRefresh);
    const occurrenceMappings = mappings.filter((r) => r.occurrenceId === occurrenceId);
    if (occurrenceMappings.length === 0) return "none";
    if (occurrenceMappings.length > 1) throw new Error(`Inconsistent RSVP mapping length ${occurrenceMappings.length}`);
    return occurrenceMappings[0];
  };

  static getUserRsvpStatusMap = async (postId: string, occurrences: GathrPostOccurrence[], forceRefresh?: boolean): Promise<UserRsvpStatusMap> => {
    const mappings = await this.getUserRsvpMappings(postId, forceRefresh);
    const res: UserRsvpStatusMap = {};
    occurrences.forEach((o) => { res[o.occurrenceId] = "notInvited"; });
    mappings.forEach((r) => { res[r.occurrenceId] = r.status; });
    return res;
  };

  static setRsvpCacheForSelf = async (postId: string, occurrenceId: number, startDate: number, newStatus: RsvpStatus) => {
    if (newStatus === "notInvited") {
      return;
    }
    const mapping = await this.getUserRsvpMapping(postId, occurrenceId);
    if (mapping !== "none") {
      mapping.status = newStatus;
    } else {
      this.rsvps[postId][1].push({
        by: this.userEmail!,
        on: postId,
        at: Date.now(),
        occurrenceId: occurrenceId,
        startDate: startDate,
        status: newStatus,
        isFresh: true,
      });
    }
  };
};

export class VideoCreatorThumbnailCache {
  private static cache: Record<string, VideoThumbnails.VideoThumbnailsResult> = {};
  static getThumbnail = async (uri: string) => {
    if (Object.hasOwn(this.cache, uri)) {
      return this.cache[uri];
    }
    const thumb = await VideoThumbnails.getThumbnailAsync(uri);
    this.cache[uri] = thumb;
    return thumb;
  };
};