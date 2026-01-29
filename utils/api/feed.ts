import { FieldPath, firebase, FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { ProfileCache, RsvpCache } from "../cache";
import { formatMonthYearLocal, getUniversityDomain, handleError } from "../helpers";
import { RsvpMapping, RsvpStatus, BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData, MediaUrlItem, UserRsvpStatusMap, ProfileCacheItem } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { router } from "expo-router";
import { GlobalData } from "../globalData";

export const getOneBasePost = async (docId: string): Promise<BasePostExternalProps | null> => {
  try {
    const doc = await getFirestore().collection("posts").doc(docId).get();
    if (!doc.exists()) return null;
    const gathrPostData = {
      ...doc.data()!,
      docId,
    } as GathrPostData;
    const [profileCache, rsvpStatusMap] = await Promise.all([
      ProfileCache.getProfileById(gathrPostData.orgId),
      RsvpCache.getUserRsvpStatusMap(doc.id, gathrPostData.occurrences),
    ]);
    return {
      gathrPostData: gathrPostData,
      rsvpStatusMap: rsvpStatusMap,
      profileCache: profileCache,
    } as BasePostExternalProps;
  } catch {
    return null;
  }
};

export const goToBasePost = (docId: string, baseRoute: string = "home") => {
  getOneBasePost(docId).then((injectedPost) => {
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
      const newMap = await RsvpCache.getUserRsvpStatusMap(basePostProps.gathrPostData.docId, basePostProps.gathrPostData.occurrences);
      return {
        ...basePostProps,
        rsvpStatus: newMap,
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
        const [profileCache, rsvpStatusMap] = await Promise.all([
          ProfileCache.getProfileById(postData.orgId),
          RsvpCache.getUserRsvpStatusMap(doc.id, postData.occurrences),
        ]);
        return { docId: doc.id, profileCache, postData, rsvpStatusMap };
      });
      const postItems = await Promise.all(postPromises);
      this.lastDate = [postItems[postItems.length - 1].postData.expired!, postItems[postItems.length - 1].postData.createdAt!];
      const newPosts: BasePostExternalProps[] = postItems.map((postItem) => ({
        profileCache: postItem.profileCache,
        gathrPostData: postItem.postData,
        rsvpStatusMap: postItem.rsvpStatusMap,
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

export class UpcomingEventPostLoader {
  static batchSize = 10;
  static postPropsList: (string | BasePostExternalProps)[] = [];
  static isLoading = false;
  static noMoreLeft = false;
  static lastItem = [Date.now(), ""];
  static firestore = getFirestore();
  static email: string | null = null;

  static setEmail = (email: string) => {
    this.email = email;
  }

  static reset = () => {
    this.postPropsList.length = 0;
    this.isLoading = false;
    this.noMoreLeft = false;
    this.lastItem = [Date.now(), ""];
  }

  static async propagateRsvpCache() {
    const newPropsPromises = this.postPropsList.map(async (basePostProps) => {
      if (typeof basePostProps === "string") return basePostProps;
      const newMap = await RsvpCache.getUserRsvpStatusMap(basePostProps.gathrPostData.docId, basePostProps.gathrPostData.occurrences);
      return {
        ...basePostProps,
        rsvpStatusMap: newMap,
      } as BasePostExternalProps;
    });
    this.postPropsList = await Promise.all(newPropsPromises);
  };

  static getPosts = async () => {
    try {
      if (this.email === null) throw new Error("Email null");
      if (this.noMoreLeft || this.isLoading) return;
      this.isLoading = true;
      const snap = await this.firestore.collection("rsvpMappings").where("by", "==", this.email).orderBy("startDate", "asc").orderBy(firebase.firestore.FieldPath.documentId()).startAfter(...this.lastItem).limit(this.batchSize).get();
      const rsvpMappings = snap.docs.map((d) => d.data() as RsvpMapping);
      if (rsvpMappings.length === 0) {
        this.noMoreLeft = true;
        return;
      }
      const postSnapshot = await this.firestore.collection("posts").where("__name__", "in", rsvpMappings.map((r) => r.on)).get();
      const gathrPosts = postSnapshot.docs.map((doc) => doc.data() as GathrPostData);
      const orgIds = gathrPosts.map((p) => p.orgId);
      const profileCaches = await ProfileCache.getProfilesByIds(orgIds);
      const postMap: Record<string, [GathrPostData, ProfileCacheItem, UserRsvpStatusMap]> = {};
      const promises = [];
      for (let i = 0; i < gathrPosts.length; i++) {
        const promise = RsvpCache.getUserRsvpStatusMap(gathrPosts[i].docId, gathrPosts[i].occurrences).then((rsvpStatusMap) => {
          postMap[gathrPosts[i].docId] = [gathrPosts[i], profileCaches[i], rsvpStatusMap];
        });
        promises.push(promise);
      }
      await Promise.all(promises);
      let postProps: BasePostExternalProps[] = rsvpMappings.map((r) => ({
        gathrPostData: postMap[r.on][0],
        profileCache: postMap[r.on][1],
        rsvpStatusMap: postMap[r.on][2],
      }));
      postProps = [...this.postPropsList.filter((item) => typeof item !== "string"), ...postProps];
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
      this.lastItem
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