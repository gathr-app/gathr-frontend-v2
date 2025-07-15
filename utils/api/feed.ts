import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { AttendanceCache, ProfileCache } from "../cache";
import { attendanceStatusFromAttendanceItem, formatMonthYearLocal, getUniversityDomain, handleError } from "../helpers";
import { AttendanceItem, AttendanceStatus, BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { router } from "expo-router";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";

export const getOneBasePost = async (docId: string, email: string): Promise<BasePostExternalProps | null> => {
  try {
    const doc = await getFirestore().collection("posts").doc(docId).get();
    if (!doc.exists) return null;
    const gathrPostData = {
      ...doc.data()!,
      docId,
    } as GathrPostData;
    const [profileCache, attendanceStatus] = await Promise.all([
      ProfileCache.getProfileById(gathrPostData.orgId),
      AttendanceCache.getAttendanceStatusForEmail(doc.id, email),
    ]);
    if (profileCache === null || attendanceStatus === null) return null;
    return {
      gathrPostData: gathrPostData,
      attendanceStatus: attendanceStatus,
      profileCache: profileCache,
    } as BasePostExternalProps;
  } catch {
    return null;
  }
};

export const goToBasePost = (docId: string, email: string, baseRoute: string = "home") => {
  getOneBasePost(docId, email).then((injectedPost) => {
    if (injectedPost === null) return;
    router.replace(baseRoute);
    router.push({
      pathname: `/${baseRoute}/orgPage`,
      params: {
        filterType: "_org",
        filterKey: injectedPost.gathrPostData.orgId,
        shortName: injectedPost.profileCache.shortName,
        description: injectedPost.profileCache.bio,
        pfpUrl: encodeURI(injectedPost.profileCache.profilePicUrl),
        memberCount: injectedPost.profileCache.memberCount,
        injectedPost: encodeURIComponent(JSON.stringify(injectedPost))
      }
    });
  });
};

export class GathrPostLoader {
  lastDate: FirebaseFirestoreTypes.Timestamp | number | null;
  noMoreLeft: boolean;
  batchSize: number;
  postPropsList: BasePostExternalProps[];
  isLoading: boolean;
  firestore: FirebaseFirestoreTypes.Module;
  feedFilterType: FeedFilterChoice;
  feedFilterKey: string;
  email: string;
  universityDomain: string;
  orgs: string[];
  tags: string[];

  constructor(filter: FeedFilter, email: string, orgs: string[], tags: string[]) {
    this.lastDate = null;
    this.batchSize = 5;
    this.noMoreLeft = false;
    this.postPropsList = [];
    this.isLoading = false;
    this.firestore = getFirestore();
    this.feedFilterType = filter.filterType;
    this.feedFilterKey = filter.filterKey;
    this.email = email;
    this.universityDomain = getUniversityDomain(email);
    this.orgs = orgs;
    this.tags = tags;
  };

  reset(filter?: FeedFilter) {
    this.lastDate = null;
    this.noMoreLeft = false;
    this.postPropsList.length = 0;
    this.isLoading = false;
    if (filter) {
      this.feedFilterType = filter.filterType;
      this.feedFilterKey = filter.filterKey;
    }
  }

  async propagateAttendanceCache() {
    const newPropsPromises = this.postPropsList.map(async (basePostProps) => {
      const newStatus_ = await AttendanceCache.getAttendanceStatusForEmail(basePostProps.gathrPostData.docId, this.email);
      const newStatus = newStatus_ ?? basePostProps.attendanceStatus;
      return {
        ...basePostProps,
        attendanceStatus: newStatus,
      } as BasePostExternalProps;
    });
    this.postPropsList = await Promise.all(newPropsPromises);
  };

  async getPosts() {
    // try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const collection = this.firestore.collection("posts");
      let docs: FirebaseFirestoreTypes.QueryDocumentSnapshot<FirebaseFirestoreTypes.DocumentData>[];
      if (this.feedFilterType === "Your Orgs") {
        const snapshotPromises: Promise<FirebaseFirestoreTypes.QuerySnapshot<FirebaseFirestoreTypes.DocumentData>>[] = [];
        for (let i = 0; i < this.orgs.length; i += 30) {
          let query = collection.where("orgId", "in", this.orgs.slice(i, i + 30)).orderBy("createdAt", "desc");
          if (this.lastDate) {
            query = query.startAfter(this.lastDate);
          }
          snapshotPromises.push(query.limit(this.batchSize).get());
        }
        const snapshots = await Promise.all(snapshotPromises);
        docs = [];
        snapshots.forEach((snapshot) => {
          docs.push(...snapshot.docs);
        })
      } else {
        let query: FirebaseFirestoreTypes.Query;
        if (this.feedFilterType === "_interest") {
          query = collection.where("tags", "array-contains", this.feedFilterKey);
        } else if (this.feedFilterType === "_org") {
          query = collection.where("orgId", "==", this.feedFilterKey);
        } else if (this.feedFilterType === "Your Interests") {
          query = collection.where("tags", "array-contains-any", this.tags);
        } else if (this.feedFilterType === "Events Today") {
          const now = new Date();
          const dayEnd = new Date();
          dayEnd.setHours(23, 59, 59, 999);
          query = collection.where("startDate", ">=", now.getTime()).where("endDate", "<=", dayEnd.getTime());
        } else {
          query = collection;
        }
        query = query.where("universityDomain", "==", this.universityDomain);
        if (this.feedFilterType !== "Events Today") {
          query = query.orderBy("createdAt", "desc");
          if (this.lastDate) {
            query = query.startAfter(this.lastDate);
          }
        } else {
          this.noMoreLeft = true;
        }
        const snapshot = await query.limit(this.batchSize).get();
        docs = snapshot.docs;
      }
      if (docs.length === 0) {
        this.noMoreLeft = true;
        return;
      }
      const postPromises = docs.map(async (doc, idx) => {
        const postData = {
          ...doc.data(),
          docId: doc.id,
        } as GathrPostData;
        const [profileCache, attendanceStatus] = await Promise.all([
          ProfileCache.getProfileById(postData.orgId),
          AttendanceCache.getAttendanceStatusForEmail(doc.id, this.email),
        ]);
        if (!attendanceStatus) throw new Error("Failed to retrieve attendance status")
        if (!profileCache) throw new Error("Failed to retrieve profile");
        return { docId: doc.id, profileCache, postData, attendanceStatus };
      });
      const postItems = await Promise.all(postPromises);
      this.lastDate = postItems[postItems.length - 1].postData.createdAt!;
      const newPosts: BasePostExternalProps[] = postItems.map((postItem) => ({
        profileCache: postItem.profileCache,
        gathrPostData: postItem.postData,
        attendanceStatus: postItem.attendanceStatus,
      }));
      this.postPropsList = [...this.postPropsList, ...newPosts];
    // } catch (error) {
    //   handleError(error);
    // } finally {
    //   this.isLoading = false;
    // }
  };
};

class UpcomingPostPaginator {
  lastDate: number | null;
  noMoreLeft: boolean;
  email: string;
  attendanceStatus: AttendanceStatus;
  batchSize: number;
  firestore: FirebaseFirestoreTypes.Module;

  constructor(email: string, attendanceStatus: AttendanceStatus, batchSize: number) {
    this.lastDate = null;
    this.noMoreLeft = false;
    this.email = email;
    this.attendanceStatus = attendanceStatus;
    this.batchSize = batchSize;
    this.firestore = getFirestore();
  }

  reset = () => {
    this.lastDate = null;
    this.noMoreLeft = false;
  }

  getAttendancePerAttendanceStatus = async (): Promise<Record<string, AttendanceItem>> => {
    if (this.noMoreLeft) {
      return {};
    }
    let query = this.firestore.collection("attendances").where(this.attendanceStatus, "array-contains", this.email).orderBy("startDateWithEntropy", "desc");
    if (this.lastDate) {
      query = query.startAfter(this.lastDate);
    }
    const snapshot = await query.limit(this.batchSize).get();
    if (snapshot.empty) {
      this.noMoreLeft = true;
      return {};
    }
    const attendanceItems: Record<string, AttendanceItem> = {};
    for (let i = 0; i < snapshot.docs.length; i++) {
      const doc = snapshot.docs[i];
      const data = doc.data() as AttendanceItem;
      attendanceItems[doc.id] = data;
      if (i === snapshot.docs.length - 1) {
        this.lastDate = data.startDateWithEntropy;
      }
    }
    return attendanceItems;
  }
}

export class UpcomingEventPostLoader {
  static batchSize = 6;
  static postPropsList: (string | BasePostExternalProps)[] = [];
  static isLoading = false;
  static noMoreLeft = false;
  static firestore = getFirestore();
  static email: string | null = null;
  static paginators: UpcomingPostPaginator[] = [];

  static setEmail = (email: string) => {
    this.email = email;
    this.paginators = [
      new UpcomingPostPaginator(email, "accepted", this.batchSize),
      // new UpcomingPostPaginator(email, "declined", this.batchSize), // do not show declined events
      new UpcomingPostPaginator(email, "tentative", this.batchSize),
      new UpcomingPostPaginator(email, "notResponded", this.batchSize),
    ];
  }

  static reset = () => {
    this.postPropsList.length = 0;
    this.isLoading = false;
    this.noMoreLeft = false;
    this.paginators.forEach((paginator) => { paginator.reset(); });
  }

  static async propagateAttendanceCache() {
    const newPropsPromises = this.postPropsList.map(async (basePostProps) => {
      if (typeof basePostProps === "string") return basePostProps;
      const newStatus_ = await AttendanceCache.getAttendanceStatusForEmail(basePostProps.gathrPostData.docId, this.email!);
      const newStatus = newStatus_ ?? basePostProps.attendanceStatus;
      return {
        ...basePostProps,
        attendanceStatus: newStatus,
      } as BasePostExternalProps;
    });
    this.postPropsList = await Promise.all(newPropsPromises);
  };

  static getPosts = async () => {
    try {
      if (this.email === null) throw new Error("Email null");
      if (this.noMoreLeft || this.isLoading) return;
      this.isLoading = true;
      const attendancePerAttendanceStatus = await Promise.all(
        this.paginators.map((paginator) => paginator.getAttendancePerAttendanceStatus())
      );
      const allAttendance = attendancePerAttendanceStatus.reduce((acc, curr) => ({...acc, ...curr}), {});
      const docIds = Object.keys(allAttendance);
      if (docIds.length === 0) {
        this.noMoreLeft = true;
        return;
      }
      const postSnapshot = await this.firestore.collection("posts").where("__name__", "in", docIds).get();
      const orgIds = postSnapshot.docs.map((doc) => (doc.data() as GathrPostData).orgId);
      const profileCaches = await ProfileCache.getProfilesByIds(orgIds);
      const postProps: BasePostExternalProps[] = [];
      if (profileCaches === null) return;
      for (let i = 0; i < postSnapshot.docs.length; i++) {
        const doc = postSnapshot.docs[i];
        const gathrPostData = {
          ...doc.data(),
          docId: doc.id,
        } as GathrPostData;
        const attendanceItem = allAttendance[doc.id];
        const basePostProps = {
          profileCache: profileCaches[i],
          gathrPostData: gathrPostData,
          attendanceStatus: attendanceStatusFromAttendanceItem(this.email, attendanceItem),
        } as BasePostExternalProps;
        postProps.push(basePostProps);
      }
      postProps.sort((a, b) => b.gathrPostData.startDate - a.gathrPostData.startDate);
      const interLeavedPostProps: (string | BasePostExternalProps)[] = [];
      let lastMonth = "";
      for (const post of postProps) {
        const currentMonth = formatMonthYearLocal(post.gathrPostData.startDate);
        if (currentMonth !== lastMonth) {
          interLeavedPostProps.push(currentMonth);
          lastMonth = currentMonth;
        }
        interLeavedPostProps.push(post);
      }
      this.postPropsList = [...this.postPropsList, ...interLeavedPostProps];
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};

type UploadMethod = "manual" | "instagram";
type MediaUploadType = "photo" | "video";
type UploadStatus = "idle" | "uploading" | "completed" | "error";
type MediaItem = { uri: string; mediaType: MediaUploadType, uploadStatus: UploadStatus, uploadPercentage: number, uploadTask: FirebaseStorageTypes.Task | null, storageIdx: number };
export class FileUploadManager {
  private static MAX_MEDIA_COUNT = 20;
  private static storage = getStorage();
  private static uploadMethod: UploadMethod = "manual";
  private static selectedMedia: MediaItem[] = []; // may be either local or remote URIs
  private static isUploading = false;
  private static indicesLeft = [...Array(this.MAX_MEDIA_COUNT).keys()];

  private static popIndex = () => {
    if (this.indicesLeft.length === 0) throw new Error("No indices left to pop");
    return this.indicesLeft.pop()!;
  };

  static setSelectedMedia = (uploadMethod: UploadMethod, mediaId: string, uris: string[], mediaTypes: MediaUploadType[]) => {
    if (uris.length === 0) throw new Error("No media URLs provided");
    if (uris.length !== mediaTypes.length) throw new Error("URLs and media types length mismatch");
    if (uris.length > this.MAX_MEDIA_COUNT) throw new Error(`Selected URLs exceed maximum count of ${this.MAX_MEDIA_COUNT}`);
    this.uploadMethod = uploadMethod;
    this.selectedMedia = uris.map((uri, idx) => ({ uri, mediaType: mediaTypes[idx], uploadStatus: "idle", uploadPercentage: 0, uploadTask: null, storageIdx: this.popIndex() }));
  };

  static addMediaItem = (uri: string, mediaType: MediaUploadType) => {
    if (this.selectedMedia.length >= this.MAX_MEDIA_COUNT) throw new Error(`Cannot add more media items, maximum count of ${this.MAX_MEDIA_COUNT} reached`);
    if (this.uploadMethod !== "manual") throw new Error("Cannot add media items when upload method is not manual");
    this.selectedMedia.push({ uri, mediaType, uploadStatus: "idle", uploadPercentage: 0, uploadTask: null, storageIdx: this.popIndex() });
  };

  static removeMediaItem = (idx: number) => {
    if (this.uploadMethod !== "manual") throw new Error("Cannot remove media items when upload method is not manual");
    if (idx < 0 || idx >= this.selectedMedia.length) throw new Error("Index out of bounds");
    const storageIdx = this.selectedMedia[idx].storageIdx;
    this.indicesLeft.push(storageIdx);
    this.selectedMedia.splice(idx, 1);
  }

  static startUploadMediaJob = async (orgId: string, targetIdx: "all" | number, handlers: { onEachUpdate: (mediaItem: MediaItem) => void, onAllComplete: (allSuccess: boolean) => void }) => {
    if (this.isUploading) return;
    this.isUploading = true;
    const targetMedia = targetIdx === "all" ? this.selectedMedia : [this.selectedMedia[targetIdx]];
    const storageUploadTaskPromises = targetMedia.map(async (mediaItem) => {
      const response = await fetch(mediaItem.uri);
      if (!response.ok) {
        throw new Error("Failed to fetch image from mediaUrl");
      }
      const blob = await response.blob();
      return this.storage.ref(`temppost/${orgId}/${mediaItem.mediaType}_${mediaItem.storageIdx}`).put(blob);
    });
    let storageUploadTasks;
    try {
      storageUploadTasks = await Promise.all(storageUploadTaskPromises);
    } catch (error) {
      handleError(error);
      this.isUploading = false;
      return;
    }
    const completionPromises = storageUploadTasks.map((taskSnapshot, idx) => new Promise<{ success: boolean, error?: string }>((resolve) => {
      this.selectedMedia[idx].uploadTask = taskSnapshot.task;
      taskSnapshot.task.on("state_changed", (snapshot) => {
        this.selectedMedia[idx].uploadPercentage = snapshot.bytesTransferred / snapshot.totalBytes;
        this.selectedMedia[idx].uploadStatus = "uploading";
        handlers.onEachUpdate(this.selectedMedia[idx]);
      }, (error) => {
        handleError(error.message);
        this.selectedMedia[idx].uploadStatus = "error";
        handlers.onEachUpdate(this.selectedMedia[idx]);
        handleError(error.message);
        resolve({ success: false, error: error.message });
      }, () => {
        this.selectedMedia[idx].uploadStatus = "completed";
        handlers.onEachUpdate(this.selectedMedia[idx]);
        resolve({ success: true });
      });
    }));
    const results = await Promise.all(completionPromises);
    const allSuccessful = results.every(result => result.success);
    this.isUploading = false;
    handlers.onAllComplete(allSuccessful);
  };

  static terminateAllUploads = () => {
    this.isUploading = false;
    for (let i = 0; i < this.selectedMedia.length; i++) {
      const mediaItem = this.selectedMedia[i];
      if (mediaItem.uploadTask) {
        mediaItem.uploadTask.cancel();
        mediaItem.uploadStatus = "idle";
        mediaItem.uploadPercentage = 0;
        mediaItem.uploadTask = null;
      }
    }
  };
};

export const createOrUpdatePost = async (method: "create" | "update", mediaId: string, title: string, description: string | null, mediaFileNames: string[], startDate: number, endDate: number, location: string, tags: string[], permalink: string, updateMessage: string): Promise<string | null> => {
  const functions = getFunctions();
  const createUpdatePostFunc = httpsCallable(functions, "testFunc");//httpsCallable(functions, `${method}Post`);
  try {
    const res = await createUpdatePostFunc({ mediaId, title, description, mediaFileNames: ["image_0.jpg"], startDate, endDate, location, tags, permalink, updateMessage });
    return res.data as string;
  } catch (error) {
    handleError(error);
    return null;
  }
};

export const deletePost = async (mediaId: string, updateMessage: string): Promise<boolean> => {
  const functions = getFunctions();
  const deletePostFunc = httpsCallable(functions, "deletePost");
  try {
    await deletePostFunc({ mediaId, updateMessage }) as { data: string };
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
}