import { fetchJson, handleError } from "../helpers";
import { GathrPostData, IgPostData, InstagramDetails } from "../interfaces";

export const retrieveInstagramProfile: (igTok: string) => Promise<InstagramDetails | null> = async (igTok) => {
    try {
        const profileUrl = `https://graph.instagram.com/v20.0/me?fields=user_id,username,profile_picture_url&access_token=${igTok}`;
        const respJson = await fetchJson(profileUrl);
        if (respJson?.user_id === undefined) {
            throw new Error("Failed to retrieve Instagram profile");
        }
        const instagramDetails: InstagramDetails = {
            userId: respJson.user_id,
            username: respJson.username,
            profilePictureUrl: respJson.profile_picture_url ?? null
        };
        return instagramDetails;
    } catch (error) {
        handleError(error);
        return null;
    }
}

export class IgPostLoader {
    nextUrl: string | null;
    noMoreLeft: boolean;
    batchSize: number;
    postData: {igPostData: IgPostData, gathrPostData: GathrPostData | null}[];
    isLoading: boolean;
    igUserid: string;
    igToken: string;

    constructor(igUserId: string, igToken: string) {
        this.nextUrl = null;
        this.batchSize = 3;
        this.noMoreLeft = false;
        this.postData = [];
        this.isLoading = false;
        this.igUserid = igUserId;
        this.igToken = igToken;
    };

    paginateMediaUrl() {
        return `https://graph.instagram.com/v20.0/${this.igUserid}/media?limit=${this.batchSize}&access_token=${this.igToken}`;
    };

    getMediaItemUrl(media_id: string) {
        return `https://graph.instagram.com/v20.0/${media_id}?fields=id,caption,media_product_type,media_type,media_url,permalink,thumbnail_url&access_token=${this.igToken}`;
    };

    async getPosts() {

        const fetchGathrPostData: (mediaId: string) => Promise<GathrPostData | null> = async (mediaId) => {
            return null; // TODO
        }

        const fetchPostsAsync: (mediaId: string) => Promise<{igPostData: IgPostData, gathrPostData: GathrPostData | null}> = async (mediaId) => {
            const [igRespJson, gathrPostData] = await Promise.all([
                fetchJson(this.getMediaItemUrl(mediaId)),
                fetchGathrPostData(mediaId),
            ]);
            if (igRespJson?.id === undefined) { throw new Error("Failed to retrieve post from Instagram"); }
            const igPostData = {
                igId: mediaId,
                igCaption: igRespJson.caption ?? null,
                igMediaType: igRespJson.media_type,
                igMediaProductType: igRespJson.media_product_type,
                igPermalink: igRespJson.permalink,
                igThumbnailUrl: igRespJson.thumbnail_url,
            };
            return { igPostData, gathrPostData };
        };

        try {
            if (this.noMoreLeft) { return; }
            this.isLoading = true;
            const respJson = await fetchJson(this.paginateMediaUrl())
            const promises: Promise<{igPostData: IgPostData, gathrPostData: GathrPostData | null}>[] = [];
            const nextUrl = respJson?.paging?.next ?? null;
            respJson?.data?.forEach(((item: any) => {
                const mediaId = item?.id;
                if (mediaId === undefined) { return; }
                promises.push(fetchPostsAsync(mediaId));
            }));
            if (promises.length === 0) { throw new Error("Failed to access post IDs"); }
            const postData = await Promise.all(promises);
            this.postData = this.postData.concat(postData);
            console.log(this.postData);
        } catch (error) {
            handleError(error);
        } finally {
            this.isLoading = false;
        }
    };
};