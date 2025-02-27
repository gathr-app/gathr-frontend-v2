import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { InstagramProfileCache } from "../cache";
import { getUniversityDomain, handleError } from "../helpers";
import { BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData, IgProfileCacheItem } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { distance } from "fastest-levenshtein";

export class SearchPaginator {
  domain: string;
  tagFilter: string;
  lastItem: {
    memberCount: number,
    username: string,
  } | null;
  noMoreLeft: boolean;
  firestore: FirebaseFirestoreTypes.Module;
  batchSize: number;
  searchResults: { igId: string, profileCache: IgProfileCacheItem }[];
  
  constructor(tagFilter: string, email: string) {
    this.domain = getUniversityDomain(email);
    this.tagFilter = tagFilter;
    this.lastItem = null;
    this.noMoreLeft = false;
    this.firestore = getFirestore();
    this.batchSize = 5;
    this.searchResults = [];
  };

  fetchOrgs = async () => {
    if (this.noMoreLeft) return;
    let query = this.firestore.collection("igProfileMappings")
      .where("universityDomain", "==", this.domain)
      .where("tags", "array-contains", this.tagFilter)
      .orderBy("memberCount", "desc")
      .orderBy("username", "desc");
    if (this.lastItem) {
      query = query.startAfter(this.lastItem.memberCount, this.lastItem.username);
    }
    const snapshot = await query.limit(this.batchSize).get();
    if (snapshot.empty) {
      this.noMoreLeft = true;
      return;
    }
    const cacheItems = await InstagramProfileCache.getProfilesBySnapshot(snapshot);
    if (cacheItems === null) return;
    const newResults = snapshot.docs.map((doc, idx) => ({
      igId: doc.data().igId as string,
      profileCache: cacheItems[idx]
    }));
    this.searchResults = [...this.searchResults, ...newResults];
  }
}

export class SearchManager {
  static orgNameMappings: { [key: string]: string } = {};
  private static isPreloaded = false;
  static firestore = getFirestore();
  static email: string | null = null;
  static resultsByFilter: Record<string, SearchPaginator> = {};

  static setEmail = (email: string) => {
    this.email = email;
  };

  static preloadOrgNames = async () => {
    if (this.isPreloaded) return;
    if (this.email === null) {
      throw new Error("Null email");
    }
    const domain = getUniversityDomain(this.email);
    const doc = await this.firestore.collection(domain).doc("allOrgs").get();
    this.orgNameMappings = doc.data() ?? {};
    this.isPreloaded = true;
  };

  private static getIdsWithSimilarityThreshold = (search: string, threshold: number): string[] => {
    const keysWithDistances = Object.keys(this.orgNameMappings).map((orgName) => ({
      orgName,
      dist: distance(search, orgName),
      isSubstring: orgName.toLowerCase().includes(search.toLowerCase()),
    })).filter((item) => (item.dist <= threshold) || item.isSubstring);
    keysWithDistances.sort((a, b) => b.dist - a.dist);
    return keysWithDistances.map((item) => this.orgNameMappings[item.orgName]).slice(0, 30);
  };

  static fetchOrgsByFilter = async (tagFilter: string): Promise<{ igId: string, profileCache: IgProfileCacheItem }[]> => {
    if (this.email === null) {
      throw new Error("Null email");
    }

    console.log("Email: ", this.email)

    tagFilter = tagFilter.trim().toLowerCase();
    console.log("Normalized tagFilter:", tagFilter);

    if (!tagFilter) {
      throw new Error("Tag filter cannot be an empty string.");
  }

    if (!this.resultsByFilter.hasOwnProperty(tagFilter)) {
      console.log(`Creating new paginator for filter: ${tagFilter}`);
      this.resultsByFilter[tagFilter] = new SearchPaginator(tagFilter, this.email);
    }else{
      console.log(`Using existing paginator for filter: ${tagFilter}`);

    }
    const paginator = this.resultsByFilter[tagFilter];
    await paginator.fetchOrgs();

    console.log("Search results after fetch:", paginator.searchResults);
    return paginator.searchResults;
  };

  static fetchOrgsByQuery = async (search: string): Promise<{ igId: string, profileCache: IgProfileCacheItem }[]> => {
    if (search === "") return [];

    const igIds = this.getIdsWithSimilarityThreshold(search, 5);
    if (igIds.length === 0) return [];

    const profiles = await InstagramProfileCache.getProfilesByIds(igIds);
    if (profiles === null) return [];

    return igIds.map((igId, index) => ({
      igId,
      profileCache: profiles[index]
    }));
  };
};
