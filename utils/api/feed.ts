import { FieldPath, FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { AttendanceCache, InstagramProfileCache } from "../cache";
import { attendanceStatusFromAttendanceItem, formatMonthYearLocal, getUniversityDomain, handleError } from "../helpers";
import { AttendanceItem, AttendanceStatus, BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

export class GathrPostLoader {
  lastDate: FirebaseFirestoreTypes.Timestamp | null;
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

  async getPosts() {
    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const collection = this.firestore.collection("posts");
      let docs: FirebaseFirestoreTypes.QueryDocumentSnapshot<FirebaseFirestoreTypes.DocumentData>[];
      if (this.feedFilterType === "Your Orgs") {
        const snapshotPromises: Promise<FirebaseFirestoreTypes.QuerySnapshot<FirebaseFirestoreTypes.DocumentData>>[] = [];
        for (let i = 0; i < this.orgs.length; i += 30) {
          let query = collection.where("igUserId", "in", this.orgs.slice(i, i + 30)).orderBy("createdAt", "desc")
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
        } else {
          query = collection;
        }
        query = query.where("universityDomain", "==", this.universityDomain).orderBy("createdAt", "desc");
        if (this.lastDate) {
          query = query.startAfter(this.lastDate);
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
          iCalUid: doc.id,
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
        title: postItem.postData.title,
        userId: postItem.postData.igUserId,
        imageUrls: postItem.postData.imageUrls,
        description: postItem.postData.description,
        startDate: new Date(postItem.postData.startDate),
        endDate: new Date(postItem.postData.endDate),
        location: postItem.postData.location,
        tags: postItem.postData.tags,
        permalink: postItem.postData.permalink,
        iCalUid: postItem.docId,
        iCalSequence: postItem.postData.iCalSequence,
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
      new UpcomingPostPaginator(email, "declined", this.batchSize),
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
          iCalUid: doc.id,
        } as GathrPostData;
        const attendanceItem = allAttendance[doc.id];
        const basePostProps = {
          profileCache: profileCaches[i],
          userId: igUserIds[i],
          title: gathrPostData.title,
          imageUrls: gathrPostData.imageUrls,
          description: gathrPostData.description,
          startDate: new Date(gathrPostData.startDate),
          endDate: new Date(gathrPostData.endDate),
          location: gathrPostData.location,
          tags: gathrPostData.tags,
          permalink: gathrPostData.permalink,
          iCalUid: gathrPostData.iCalUid,
          iCalSequence: gathrPostData.iCalSequence,
          attendanceStatus: attendanceStatusFromAttendanceItem(this.email, attendanceItem),
        } as BasePostExternalProps;
        postProps.push(basePostProps);
      }
      postProps.sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
      const interLeavedPostProps: (string | BasePostExternalProps)[] = [];
      let lastMonth = "";
      for (const post of postProps) {
        const currentMonth = formatMonthYearLocal(post.startDate);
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

export const createOrUpdatePost = async (method: "create" | "update", igId: string, title: string, description: string | null, imageUrls: string[], startDate: number, endDate: number, location: string, tags: string[], permalink: string): Promise<string | null> => {
  const functions = getFunctions();
  const createUpdatePostFunc = httpsCallable(functions, `${method}Post`);
  try {
    const res = await createUpdatePostFunc({ igId, title, description, imageUrls, startDate, endDate, location, tags, permalink }) as { data: string };
    return res.data;
  } catch (error) {
    handleError(error);
    return null;
  }
};

export const deletePost = async (igId: string): Promise<boolean> => {
  const functions = getFunctions();
  const deletePostFunc = httpsCallable(functions, "deletePost");
  try {
    await deletePostFunc({ igId }) as { data: string };
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
}