import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { InstagramProfileCache } from "../cache";
import { getUniversityDomain, handleError } from "../helpers";
import { IgProfileCacheItem } from "../interfaces";
import { distance } from "fastest-levenshtein";
import { fuzzy } from "fast-fuzzy";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
    this.batchSize = 12;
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
      igId: doc.id as string,
      profileCache: cacheItems[idx]
    }));
    this.lastItem = {
      memberCount: newResults[newResults.length - 1].profileCache.memberCount,
      username: newResults[newResults.length - 1].profileCache.username,
    }
    this.searchResults = [...this.searchResults, ...newResults];
  }
}

export class SearchManager {
  static orgMappings: Record<string, {
    username: string;
    name: string | null;
    bio: string | null;
  }> = {};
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
    const lastUpdateTimeStr = await AsyncStorage.getItem("allOrgs_lastUpdateTime");
    let refreshNeeded = true;
    if (lastUpdateTimeStr !== null) {
      const updateDoc = await this.firestore.collection("allOrgsUpdates").doc(domain).get();
      const update = updateDoc.data()?.update as undefined | number;
      if (update !== undefined && update < Number(lastUpdateTimeStr)) {
        refreshNeeded = false;
      }
    }
    if (refreshNeeded) {
      const doc = await this.firestore.collection("allOrgs").doc(domain).get({ source: "server" });
      this.orgMappings = doc.data() ?? {};
      await AsyncStorage.multiSet([
        ["allOrgs_cached", JSON.stringify(this.orgMappings)],
        ["allOrgs_lastUpdateTime", new Date().getTime().toString()]
      ]);
    } else {
      const mappings = await AsyncStorage.getItem("allOrgs_cached");
      if (mappings === null) {
        this.orgMappings = {};
      } else {
        this.orgMappings = JSON.parse(mappings);
      }
    }
    this.isPreloaded = true;
  };

  private static getIdsWithSimilarityThreshold = (search: string, threshold: number): string[] => {
    const keysWithDistances = Object.entries(this.orgMappings).map(([igId, { username, bio, name }]) => {
      const nameScore = fuzzy(search, name ?? "");
      const bioScore = fuzzy(search, bio ?? "");
      const usernameScore = fuzzy(search, username);
      return {
        igId,
        score: 0.4 * nameScore + 0.3 * usernameScore + 0.3 * bioScore,
      }
    });
    keysWithDistances.sort((a, b) => b.score - a.score);
    // firestore restriction of 30 for "in" query
    return keysWithDistances.slice(0, 30).map((item) => item.igId);
  };

  static fetchOrgsByFilter = async (tagFilter: string): Promise<{ igId: string, profileCache: IgProfileCacheItem }[]> => {
    try {
      if (this.email === null) {
        throw new Error("Null email");
      }
      if (!tagFilter) {
        throw new Error("Tag filter cannot be an empty string.");
      }

      tagFilter = tagFilter.replaceAll("\n", " "); // some categories have newlines when displayed in search view
      if (!this.resultsByFilter.hasOwnProperty(tagFilter)) {
        this.resultsByFilter[tagFilter] = new SearchPaginator(tagFilter, this.email);
      }
      const paginator = this.resultsByFilter[tagFilter];
      await paginator.fetchOrgs();

      return paginator.searchResults;
    } catch (error) {
      handleError(error);
      return [];
    }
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
