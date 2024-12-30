import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { fetchJson, handleError } from "../helpers";
import { BasePostExternalProps, BasePostProps, GathrPostData, IgGathrPostData, IgPostData, IgProfileCacheItem, InstagramDetails, UserProps } from "../interfaces";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";

export const retrieveInstagramProfile: (igTok: string) => Promise<InstagramDetails | null> = async (igTok) => {
  try {
    const profileUrl = `https://graph.instagram.com/v20.0/me?fields=user_id,username,name,profile_picture_url&access_token=${igTok}`;
    const respJson = await fetchJson(profileUrl);
    if (respJson?.user_id === undefined) {
      throw new Error("Failed to retrieve Instagram profile");
    }
    const instagramDetails: InstagramDetails = {
      userId: respJson.user_id,
      name: respJson.name ?? respJson.username,
      username: respJson.username,
      profilePictureUrl: respJson.profile_picture_url ?? null
    };
    return instagramDetails;
  } catch (error) {
    handleError(error);
    return null;
  }
};

export const unlinkInstagram: (authUser: FirebaseAuthTypes.User) => Promise<void> = async (authUser) => {
  try {
    const functions = getFunctions();
    const unlinkInstagramFunc = httpsCallable(functions, "unlinkInstagram");
    await unlinkInstagramFunc();
    await authUser.getIdTokenResult(true);
  } catch (error) {
    handleError(error);
  }
}

export class IgPostLoader {
  nextUrl: string | null;
  noMoreLeft: boolean;
  batchSize: number;
  postData: IgGathrPostData[];
  isLoading: boolean;
  igUserId: string;
  igToken: string;
  firestore: FirebaseFirestoreTypes.Module

  constructor() {
    this.nextUrl = null;
    this.batchSize = 9;
    this.noMoreLeft = false;
    this.postData = [];
    this.isLoading = false;
    this.igUserId = "";
    this.igToken = "";
    this.firestore = getFirestore();
  };

  isInactive() {
    return this.igUserId === "" || this.igToken === "";
  }

  setCredentials(igUserId: string, igToken: string) {
    this.igUserId = igUserId;
    this.igToken = igToken;
  }

  paginateMediaUrl() {
    return `https://graph.instagram.com/v20.0/${this.igUserId}/media?limit=${this.batchSize}&access_token=${this.igToken}`;
  };

  getMediaItemUrl(media_id: string) {
    return `https://graph.instagram.com/v20.0/${media_id}?fields=id,caption,media_product_type,media_type,media_url,permalink,thumbnail_url&access_token=${this.igToken}`;
  };

  async getPosts() {

    const fetchGathrPostData: (mediaId: string) => Promise<GathrPostData | null> = async (mediaId) => {
      const snapshot = await this.firestore.collection("posts").where("igMediaId", "==", mediaId).get();
      if (snapshot.docs.length !== 1) return null;
      return snapshot.docs[0].data() as GathrPostData;
    }

    const fetchPostsAsync: (mediaId: string) => Promise<IgGathrPostData> = async (mediaId) => {
      const [igRespJson, gathrPostData] = await Promise.all([
        fetchJson(this.getMediaItemUrl(mediaId)),
        fetchGathrPostData(mediaId),
      ]);
      if (igRespJson?.id === undefined) { throw new Error("Failed to retrieve post from Instagram"); }
      const igPostData: IgPostData = {
        igId: mediaId,
        igCaption: igRespJson.caption ?? null,
        igMediaType: igRespJson.media_type,
        igMediaProductType: igRespJson.media_product_type,
        igPermalink: igRespJson.permalink,
        igThumbnailUrl: igRespJson.thumbnail_url,
        igMediaUrl: igRespJson.media_url,
      };
      return { igPostData, gathrPostData };
    };

    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const respJson = await fetchJson(this.nextUrl ?? this.paginateMediaUrl())
      const promises: Promise<IgGathrPostData>[] = [];
      const nextUrl = respJson?.paging?.next ?? null;
      respJson?.data?.forEach(((item: any) => {
        const mediaId = item?.id;
        if (mediaId === undefined) { return; }
        promises.push(fetchPostsAsync(mediaId));
      }));
      if (promises.length === 0) { throw new Error("Failed to access post IDs"); }
      const postData = await Promise.all(promises);
      this.postData = [...this.postData, ...postData];
      this.nextUrl = nextUrl;
      this.noMoreLeft = nextUrl === null;
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};