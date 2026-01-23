import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { fetchJson, handleError } from "../helpers";
import { RsvpMapping, GathrPostData, IgGathrPostData, IgPostData, InstagramDetails, MediaUrlItem } from "../interfaces";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { getFirestore } from "@react-native-firebase/firestore";
import { RsvpCache } from "../cache";
import { Image } from "expo-image";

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

export const unlinkOrganization: (authUser: FirebaseAuthTypes.User) => Promise<void> = async (authUser) => {
  try {
    const functions = getFunctions();
    const unlinkOrganizationFunc = httpsCallable(functions, "unlinkOrganization");
    await unlinkOrganizationFunc();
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
  static orgId = "";
  static firestore = getFirestore();

  static resetPosts() {
    this.nextUrl = null;
    this.noMoreLeft = false;
    this.postData.length = 0;
    this.isLoading = false;
  }

  static setCredentials(igUserId: string, igToken: string, orgId: string) {
    this.igUserId = igUserId;
    this.igToken = igToken;
    this.orgId = orgId;
  }

  static paginateMediaUrl() {
    return `https://graph.instagram.com/v22.0/me/media?limit=${this.batchSize}&fields=id,caption,media_product_type,media_type,media_url,thumbnail_url,permalink,children{id,media_type,media_url,thumbnail_url}&access_token=${this.igToken}`;
  };

  private static getIgPostFromIgMediaResp = async (igMediaId: string, igRespJson: any): Promise<IgPostData> => { // eslint-disable-line
    const formattedIgResp = igRespJson.children?.data ?? [igRespJson];
    const igMediaUrls: MediaUrlItem[] = await Promise.all(
      formattedIgResp.map(async (child: any, idx: number) => { // eslint-disable-line
        const thumbUrl = child.thumbnail_url ?? child.media_url
        await Image.prefetch(thumbUrl);
        const imgSource = await Image.loadAsync(thumbUrl);
        return {
          url: child.media_url,
          thumbUrl: thumbUrl,
          width: imgSource.width,
          height: imgSource.height,
          type: child.thumbnail_url ? "video" : "image",
          storageIdx: idx,
        }
      })
    );
    const igPostData: IgPostData = {
      igMediaId: igMediaId,
      igCaption: igRespJson.caption ?? null,
      igMediaProductType: igRespJson.media_product_type,
      igPermalink: igRespJson.permalink,
      igMediaUrls: igMediaUrls,
      igThumbUrl: igMediaUrls[0].thumbUrl,
    };
    return igPostData;
  };

  static async getOnePost(igMediaId: string): Promise<IgGathrPostData | null> { // create post from notificaction press
    const snapshot = await this.firestore.collection("posts").where("mediaId", "==", `instagram_${igMediaId}`).where("orgId", "==", this.orgId).get();
    if (!snapshot.empty) return null; // do not get post if already posted
    const mediaUrl = `https://graph.instagram.com/v22.0/${igMediaId}?fields=id,caption,media_product_type,media_type,media_url,thumbnail_url,permalink,children{id,media_type,media_url,thumbnail_url}&access_token=${this.igToken}`;
    const igRespJson = await fetchJson(mediaUrl);
    const igPostData = await this.getIgPostFromIgMediaResp(igMediaId, igRespJson);
    return {
      igPostData,
      gathrPostData: null,
      rsvpMappings: null,
    };
  };

  static async getPosts(): Promise<void> {

    const fetchGathrPostData = async (igMediaId: string): Promise<[GathrPostData | null, RsvpMapping[] | null]> => {
      const snapshot = await this.firestore.collection("posts").where("mediaId", "==", `instagram_${igMediaId}`).where("orgId", "==", this.orgId).get();
      if (snapshot.docs.length !== 1) return [null, null];
      const gathrPostData = {
        ...snapshot.docs[0].data(),
        docId: snapshot.docs[0].id,
      } as GathrPostData;
      const rsvpItem = await RsvpCache.getFullRsvpMappings(snapshot.docs[0].id);
      return [gathrPostData, rsvpItem];
    };

    const fetchPostAsync = async (igMediaId: string, igRespJson: any): Promise<IgGathrPostData> => { // eslint-disable-line
      const [
        [gathrPostData, rsvpMappings],
        igPostData
      ] = await Promise.all([
        fetchGathrPostData(igMediaId),
        this.getIgPostFromIgMediaResp(igMediaId, igRespJson)
      ]);
      return { igPostData, gathrPostData, rsvpMappings };
    };

    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      const respJson = await fetchJson(this.nextUrl ?? this.paginateMediaUrl());
      const promises: Promise<IgGathrPostData>[] = [];
      const nextUrl = respJson?.paging?.next ?? null;
      respJson?.data?.forEach(((item: any) => { // eslint-disable-line
        const igMediaId = item?.id;
        if (igMediaId === undefined) return;
        promises.push(fetchPostAsync(igMediaId, item));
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