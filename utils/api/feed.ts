import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { BasePostExternalProps, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

export class GathrPostLoader {
  lastScore: number | null;
  noMoreLeft: boolean;
  batchSize: number;
  postPropsList: BasePostExternalProps[];
  isLoading: boolean;
  firestore: FirebaseFirestoreTypes.Module
  storage: FirebaseStorageTypes.Module

  constructor() {
    this.lastScore = null;
    this.batchSize = 5;
    this.noMoreLeft = false;
    this.postPropsList = [];
    this.isLoading = false;
    this.firestore = getFirestore();
    this.storage = getStorage();
  };

  reset() {
    this.lastScore = null;
    this.noMoreLeft = false;
    this.postPropsList.length = 0;
    this.isLoading = false;
  }

  async getPosts() {

    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      let snapshot;
      if (this.lastScore) {
        snapshot = await this.firestore
          .collection("posts")
          .orderBy("createdAt", "desc")
          .startAfter(this.lastScore)
          .limit(this.batchSize)
          .get();
      } else {
        snapshot = await this.firestore
          .collection("posts")
          .orderBy("createdAt", "desc")
          .limit(this.batchSize)
          .get();
      }
      if (snapshot.empty) {
        this.noMoreLeft = true;
        return;
      }
      const postPromises = snapshot.docs.map(async (doc, idx) => {
        const postData = doc.data() as GathrPostData;
        const profileCache = await InstagramProfileCache.getProfileById(postData.igUserId);
        return { idx, profileCache, postData };
      });
      const postItems = await Promise.all(postPromises);
      postItems.sort((a, b) => a.idx - b.idx);
      const newPosts: BasePostExternalProps[] = postItems.map((postItem) => ({
        orgUsername: postItem.profileCache.username,
        pfpUri: postItem.profileCache.profilePicUrl,
        imageUri: postItem.postData.imageUrl,
        description: postItem.postData.description,
        startDate: new Date(postItem.postData.startDate),
        endDate: new Date(postItem.postData.endDate),
        location: postItem.postData.location,
      }));
      this.postPropsList = [...this.postPropsList, ...newPosts];
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};

export const createOrUpdatePost = async (method: "create" | "update", igId: string, title: string, description: string | null, imageUrl: string, startDate: number, endDate: number, location: string, tags: string[]) => {
  const functions = getFunctions();
  const createUpdatePostFunc = httpsCallable(functions, `${method}Post`);
  try {
    await createUpdatePostFunc({ igId, title, description, imageUrl, startDate, endDate, location, tags });
  } catch (error) {
    handleError(error);
  }
};

export const deletePost = async (igId: string) => {
  const functions = getFunctions();
  const deletePostFunc = httpsCallable(functions, "deletePost");
  try {
    await deletePostFunc({ igId });
  } catch (error) {
    handleError(error);
  }
}