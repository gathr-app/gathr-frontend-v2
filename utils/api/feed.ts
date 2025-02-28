import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { AttendanceCache, InstagramProfileCache } from "../cache";
import { attendanceStatusFromAttendanceItem, formatMonthYearLocal, getUniversityDomain, handleError } from "../helpers";
import { AttendanceItem, AttendanceStatus, BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { GlobalData } from "../globalData";
import { router } from "expo-router";

export const getOneBasePost = async (docId: string, email: string): Promise<BasePostExternalProps | null> => {
  try {
    const doc = await getFirestore().collection("posts").doc(docId).get();
    if (!doc.exists) return null;
    const gathrPostData = {
      ...doc.data()!,
      docId,
    } as GathrPostData;
    const [profileCache, attendanceStatus] = await Promise.all([
      InstagramProfileCache.getProfileById(gathrPostData.igUserId),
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
        filterKey: injectedPost.gathrPostData.igUserId,
        username: injectedPost.profileCache.username,
        description: injectedPost.profileCache.bio,
        pfpUrl: injectedPost.profileCache.profilePicUrl ? encodeURI(injectedPost.profileCache.profilePicUrl) : injectedPost.profileCache.profilePicUrl,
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
    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const collection = this.firestore.collection("posts");
      let docs: FirebaseFirestoreTypes.QueryDocumentSnapshot<FirebaseFirestoreTypes.DocumentData>[];
      if (this.feedFilterType === "Your Orgs") {
        const snapshotPromises: Promise<FirebaseFirestoreTypes.QuerySnapshot<FirebaseFirestoreTypes.DocumentData>>[] = [];
        for (let i = 0; i < this.orgs.length; i += 30) {
          let query = collection.where("igUserId", "in", this.orgs.slice(i, i + 30)).orderBy("createdAt", "desc");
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
          query = collection.where("igUserId", "==", this.feedFilterKey);
        } else if (this.feedFilterType === "Your Interests") {
          query = collection.where("tags", "array-contains-any", this.tags);
        } else if (this.feedFilterType === "Happening Today") {
          const now = new Date();
          const dayEnd = new Date();
          dayEnd.setHours(23, 59, 59, 999);
          query = collection.where("startDate", ">=", now.getTime()).where("endDate", "<=", dayEnd.getTime());
        } else {
          query = collection;
        }
        query = query.where("universityDomain", "==", this.universityDomain);
        if (this.feedFilterType !== "Happening Today") {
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
          InstagramProfileCache.getProfileById(postData.igUserId),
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
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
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
  static batchSize = 5;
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
      const igUserIds = postSnapshot.docs.map((doc) => (doc.data() as GathrPostData).igUserId);
      const profileCaches = await InstagramProfileCache.getProfilesByIds(igUserIds);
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

export const createOrUpdatePost = async (method: "create" | "update", igId: string, title: string, description: string | null, imageUrls: string[], startDate: number, endDate: number, location: string, tags: string[], permalink: string, updateMessage: string): Promise<string | null> => {
  const functions = getFunctions();
  const createUpdatePostFunc = httpsCallable(functions, `${method}Post`);
  try {
    const res = await createUpdatePostFunc({ igId, title, description, imageUrls, startDate, endDate, location, tags, permalink, updateMessage });
    return res.data as string;
  } catch (error) {
    handleError(error);
    return null;
  }
};

export const deletePost = async (igId: string, updateMessage: string): Promise<boolean> => {
  const functions = getFunctions();
  const deletePostFunc = httpsCallable(functions, "deletePost");
  try {
    await deletePostFunc({ igId, updateMessage }) as { data: string };
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
}