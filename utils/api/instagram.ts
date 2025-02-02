import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { fetchJson, handleError } from "../helpers";
import { AttendanceItem, BasePostExternalProps, BasePostProps, GathrPostData, IgGathrPostData, IgPostData, IgProfileCacheItem, InstagramDetails, UserProps } from "../interfaces";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";

export const retrieveInstagramProfile: (igTok: string) => Promise<InstagramDetails | null> = async (igTok) => {
  try {
    const profileUrl = `https://graph.instagram.com/v22.0/me?fields=user_id,username,name,profile_picture_url&access_token=${igTok}`;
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
  static nextUrl: string | null = null;
  static noMoreLeft = false;
  static batchSize = 9;
  static postData: IgGathrPostData[] = [];
  static isLoading = false;
  static igUserId = "";
  static igToken = "";
  static firestore = getFirestore();

  static isInactive() {
    return this.igUserId === "" || this.igToken === "";
  }

  static resetPosts() {
    this.nextUrl = null;
    this.noMoreLeft = false;
    this.postData.length = 0;
    this.isLoading = false;
  }

  static setCredentials(igUserId: string, igToken: string) {
    this.igUserId = igUserId;
    this.igToken = igToken;
  }

  static paginateMediaUrl() {
    return `https://graph.instagram.com/v22.0/me/media?limit=${this.batchSize}&fields=id,caption,media_product_type,media_type,media_url,permalink,thumbnail_url,children{id,media_type,media_url,thumbnail_url}&access_token=${this.igToken}`;
  };

  static async getOnePost(mediaId: string): Promise<IgGathrPostData | null> { // create post from notificaction press
    const snapshot = await this.firestore.collection("posts").where("igMediaId", "==", mediaId).get();
    if (!snapshot.empty) return null; // do not get post if already posted
    const mediaUrl = `https://graph.instagram.com/v22.0/${mediaId}?fields=id,caption,media_product_type,media_type,media_url,permalink,thumbnail_url&access_token=${this.igToken}`;
    const igRespJson = await fetchJson(mediaUrl);
    const igPostData: IgPostData = {
      igId: mediaId,
      igCaption: igRespJson.caption ?? null,
      igMediaType: igRespJson.media_type,
      igMediaProductType: igRespJson.media_product_type,
      igPermalink: igRespJson.permalink,
      igMediaUrls: [igRespJson.thumbnail_url ?? igRespJson.media_url],
    };
    return {
      igPostData,
      gathrPostData: null,
      attendanceItem: null,
    };
  }

  static async getPosts(): Promise<void> {

    const fetchGathrPostData: (mediaId: string) => Promise<[GathrPostData | null, AttendanceItem | null]> = async (mediaId) => {
      const snapshot = await this.firestore.collection("posts").where("igMediaId", "==", mediaId).get();
      if (snapshot.docs.length !== 1) return [null, null];
      const gathrPostData = snapshot.docs[0].data() as GathrPostData;
      const doc = await this.firestore.collection("attendances").doc(snapshot.docs[0].id).get();
      const data = doc.data();
      const attendanceItem: AttendanceItem = {
        accepted: data?.accepted ?? [],
        declined: data?.declined ?? [],
        tentative: data?.tentative ?? [],
      };
      return [gathrPostData, attendanceItem];
    }


    const fetchPostAsync: (mediaId: string, igRespJson: any) => Promise<IgGathrPostData> = async (mediaId, igRespJson) => {
      const [gathrPostData, attendanceItem] = await fetchGathrPostData(mediaId);
      let igMediaUrls: string[] | undefined = igRespJson.children?.data?.map((child: any) => child.thumbnail_url ?? child.media_url);
      if (!igMediaUrls?.length) {
        igMediaUrls = [igRespJson.thumbnail_url ?? igRespJson.media_url];
      }
      const igPostData: IgPostData = {
        igId: mediaId,
        igCaption: igRespJson.caption ?? null,
        igMediaType: igRespJson.media_type,
        igMediaProductType: igRespJson.media_product_type,
        igPermalink: igRespJson.permalink,
        igMediaUrls: igMediaUrls,
      };
      return { igPostData, gathrPostData, attendanceItem };
    };

    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const respJson = await fetchJson(this.nextUrl ?? this.paginateMediaUrl())
      const promises: Promise<IgGathrPostData>[] = [];
      const nextUrl = respJson?.paging?.next ?? null;
      respJson?.data?.forEach(((item: any) => {
        const mediaId = item?.id;
        if (mediaId === undefined) return;
        promises.push(fetchPostAsync(mediaId, item));
      }));
      if (promises.length === 0) return;
      this.nextUrl = nextUrl;
      this.noMoreLeft = nextUrl === null;
      const postData = await Promise.all(promises);
      this.postData = [...this.postData, ...postData];
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};