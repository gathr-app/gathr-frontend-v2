import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { ProfileCache, RsvpCache } from "../cache";
import { rsvpStatusFromRsvpItem, formatMonthYearLocal, getUniversityDomain, handleError } from "../helpers";
import { RsvpItem, RsvpStatus, BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData, MediaUrlItem } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { router } from "expo-router";
import { GlobalData } from "../globalData";

export const getOneBasePost = async (docId: string, email: string): Promise<BasePostExternalProps | null> => {
  try {
    const doc = await getFirestore().collection("posts").doc(docId).get();
    if (!doc.exists()) return null;
    const gathrPostData = {
      ...doc.data()!,
      docId,
    } as GathrPostData;
    const [profileCache, rsvpStatus] = await Promise.all([
      ProfileCache.getProfileById(gathrPostData.orgId),
      RsvpCache.getRsvpStatusForEmail(doc.id, email),
    ]);
    if (profileCache === null || rsvpStatus === null) return null;
    return {
      gathrPostData: gathrPostData,
      rsvpStatus: rsvpStatus,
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
    GlobalData.orgProps = {
      filterType: "_org",
      filterKey: injectedPost.gathrPostData.orgId,
      shortName: injectedPost.profileCache.shortName,
      description: injectedPost.profileCache.bio,
      pfpUrl: injectedPost.profileCache.profilePicUrl,
      memberCount: injectedPost.profileCache.memberCount,
      injectedPost: injectedPost,
    };
    router.push(`/${baseRoute}/orgPage`);
  });
};

export class GathrPostLoader {
  lastDate: [number, FirebaseFirestoreTypes.Timestamp | number] | null;
  noMoreLeft: boolean;
  errored: boolean;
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
    this.batchSize = 7;
    this.noMoreLeft = false;
    this.errored = false;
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

  async propagateRsvpCache() {
    const newPropsPromises = this.postPropsList.map(async (basePostProps) => {
      const newStatus_ = await RsvpCache.getRsvpStatusForEmail(basePostProps.gathrPostData.docId, this.email);
      const newStatus = newStatus_ ?? basePostProps.rsvpStatus;
      return {
        ...basePostProps,
        rsvpStatus: newStatus,
      } as BasePostExternalProps;
    });
    this.postPropsList = await Promise.all(newPropsPromises);
  };

  async getPosts() {
    try {
      if (this.noMoreLeft || this.isLoading || this.errored) { return; }
      this.isLoading = true;
      const collection = this.firestore.collection("posts");
      let docs: FirebaseFirestoreTypes.QueryDocumentSnapshot<FirebaseFirestoreTypes.DocumentData>[];
      if (this.feedFilterType === "Your Orgs") {
        const snapshotPromises: Promise<FirebaseFirestoreTypes.QuerySnapshot<FirebaseFirestoreTypes.DocumentData>>[] = [];
        for (let i = 0; i < this.orgs.length; i += 30) {
          let query = collection.where("orgId", "in", this.orgs.slice(i, i + 30)).orderBy("expired", "asc").orderBy("createdAt", "desc");
          if (this.lastDate) {
            query = query.startAfter(...this.lastDate);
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
          const dayStart = new Date();
          dayStart.setHours(0, 0, 0, 0);
          const dayEnd = new Date();
          dayEnd.setHours(23, 59, 59, 999);
          query = collection.where("startDate", ">=", dayStart.getTime()).where("endDate", "<=", dayEnd.getTime());
        } else {
          query = collection;
        }
        query = query.where("universityDomain", "==", this.universityDomain);
        if (this.feedFilterType === "Events Today") {
          this.noMoreLeft = true;
        } else {
          query = query.orderBy("expired", "asc").orderBy("createdAt", "desc");
          if (this.lastDate) {
            query = query.startAfter(...this.lastDate).limit(this.batchSize);
          } else {
            query = query.limit(this.batchSize);
          }
        }
        const snapshot = await query.get();
        docs = snapshot.docs;
      }
      if (docs.length === 0) {
        this.noMoreLeft = true;
        return;
      }
      const postPromises = docs.map(async (doc) => {
        const postData = {
          ...doc.data(),
          docId: doc.id,
        } as GathrPostData;
        const [profileCache, rsvpStatus] = await Promise.all([
          ProfileCache.getProfileById(postData.orgId),
          RsvpCache.getRsvpStatusForEmail(doc.id, this.email),
        ]);
        if (!rsvpStatus) throw new Error("Failed to retrieve rsvp status")
        if (!profileCache) throw new Error("Failed to retrieve profile");
        return { docId: doc.id, profileCache, postData, rsvpStatus };
      });
      const postItems = await Promise.all(postPromises);
      this.lastDate = [postItems[postItems.length - 1].postData.expired!, postItems[postItems.length - 1].postData.createdAt!];
      const newPosts: BasePostExternalProps[] = postItems.map((postItem) => ({
        profileCache: postItem.profileCache,
        gathrPostData: postItem.postData,
        rsvpStatus: postItem.rsvpStatus,
      }));
      if (this.feedFilterType === "Events Today") {
        newPosts.sort((a, b) => {
          const aExp = Number(a.gathrPostData.endDate < Date.now());
          const bExp = Number(b.gathrPostData.endDate < Date.now());
          if (aExp !== bExp) {
            return aExp - bExp;
          }
          return b.gathrPostData.startDate - a.gathrPostData.startDate;
        })
      }
      this.postPropsList = [...this.postPropsList, ...newPosts];
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("A non-empty array is required for 'array-contains-any' filters"))) {
        handleError(error);
        this.errored = true;
      }
    } finally {
      this.isLoading = false;
    }
  };
};

class UpcomingPostPaginator {
  lastDate: number;
  noMoreLeft: boolean;
  email: string;
  rsvpStatus: RsvpStatus;
  batchSize: number;
  firestore: FirebaseFirestoreTypes.Module;

  constructor(email: string, rsvpStatus: RsvpStatus, batchSize: number) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    this.lastDate = today.getTime();
    this.noMoreLeft = false;
    this.email = email;
    this.rsvpStatus = rsvpStatus;
    this.batchSize = batchSize;
    this.firestore = getFirestore();
  }

  reset = () => {
    this.lastDate = Date.now();
    this.noMoreLeft = false;
  }

  getRsvpsPerRsvpStatus = async (): Promise<Record<string, RsvpItem>> => {
    if (this.noMoreLeft) {
      return {};
    }
    const query = this.firestore.collection("rsvps").where(this.rsvpStatus, "array-contains", this.email).orderBy("startDateWithEntropy", "asc").startAfter(this.lastDate);
    const snapshot = await query.limit(this.batchSize).get();
    if (snapshot.empty) {
      this.noMoreLeft = true;
      return {};
    }
    const rsvpItems: Record<string, RsvpItem> = {};
    for (let i = 0; i < snapshot.docs.length; i++) {
      const doc = snapshot.docs[i];
      const data = doc.data() as RsvpItem;
      rsvpItems[doc.id] = data;
      if (i === snapshot.docs.length - 1) {
        this.lastDate = data.startDateWithEntropy;
      }
    }
    return rsvpItems;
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

  static async propagateRsvpCache() {
    const newPropsPromises = this.postPropsList.map(async (basePostProps) => {
      if (typeof basePostProps === "string") return basePostProps;
      const newStatus_ = await RsvpCache.getRsvpStatusForEmail(basePostProps.gathrPostData.docId, this.email!);
      const newStatus = newStatus_ ?? basePostProps.rsvpStatus;
      return {
        ...basePostProps,
        rsvpStatus: newStatus,
      } as BasePostExternalProps;
    });
    this.postPropsList = await Promise.all(newPropsPromises);
  };

  static getPosts = async () => {
    try {
      if (this.email === null) throw new Error("Email null");
      if (this.noMoreLeft || this.isLoading) return;
      this.isLoading = true;
      const rsvpsPerRsvpStatus = await Promise.all(
        this.paginators.map((paginator) => paginator.getRsvpsPerRsvpStatus())
      );
      const allRsvps = rsvpsPerRsvpStatus.reduce((acc, curr) => ({...acc, ...curr}), {});
      const docIds = Object.keys(allRsvps);
      if (docIds.length === 0) {
        this.noMoreLeft = true;
        return;
      }
      const postSnapshot = await this.firestore.collection("posts").where("__name__", "in", docIds).get();
      const orgIds = postSnapshot.docs.map((doc) => (doc.data() as GathrPostData).orgId);
      const profileCaches = await ProfileCache.getProfilesByIds(orgIds);
      let postProps: BasePostExternalProps[] = [];
      if (profileCaches === null) return;
      for (let i = 0; i < postSnapshot.docs.length; i++) {
        const doc = postSnapshot.docs[i];
        const gathrPostData = {
          ...doc.data(),
          docId: doc.id,
        } as GathrPostData;
        const rsvpItem = allRsvps[doc.id];
        const basePostProps = {
          profileCache: profileCaches[i],
          gathrPostData: gathrPostData,
          rsvpStatus: rsvpStatusFromRsvpItem(this.email, rsvpItem),
        } as BasePostExternalProps;
        postProps.push(basePostProps);
      }
      postProps = [...this.postPropsList.filter((item) => typeof item !== "string"), ...postProps];
      postProps.sort((a, b) => a.gathrPostData.startDate - b.gathrPostData.startDate);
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
      this.postPropsList = interLeavedPostProps;
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};

export const createOrUpdatePost = async (
    method: "create" | "update",
    mediaId: string,
    title: string,
    description: string | null,
    mediaFileNames: { name: string, width: number, height: number }[],
    startDate: number,
    endDate: number,
    location: string,
    tags: string[],
    permalink: string,
    updateMessage: string,
  ): Promise<{ docId: string, mediaUrls: MediaUrlItem[] } | null> => {
  const functions = getFunctions();
  const createUpdatePostFunc = httpsCallable(functions, `${method}Post`);
  try {
    const res = await createUpdatePostFunc({ mediaId, title, description, mediaFileNames, startDate, endDate, location, tags, permalink, updateMessage });
    return res.data as { docId: string, mediaUrls: MediaUrlItem[] };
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
};

export const sendGenericPushMessage = async (docId: string, message: string) => {
  const functions = getFunctions();
  const sendGenericPushMessageFunc = httpsCallable(functions, "sendGenericPushMessage");
  try {
    await sendGenericPushMessageFunc({ docId, message }) as { data: string };
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};