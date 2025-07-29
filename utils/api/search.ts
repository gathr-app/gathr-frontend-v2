import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { ProfileCache } from "../cache";
import { getUniversityDomain, handleError } from "../helpers";
import { ProfileCacheItem } from "../interfaces";
import { fuzzy } from "fast-fuzzy";
import AsyncStorage from "@react-native-async-storage/async-storage";

export class SearchPaginator {
  domain: string;
  tagFilter: string;
  lastItem: {
    memberCount: number,
    shortName: string,
  } | null;
  noMoreLeft: boolean;
  firestore: FirebaseFirestoreTypes.Module;
  batchSize: number;
  searchResults: { orgId: string, profileCache: ProfileCacheItem }[];
  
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
    let query = this.firestore.collection("profileMappings")
      .where("universityDomain", "==", this.domain)
      .where("tags", "array-contains", this.tagFilter)
      .orderBy("memberCount", "desc")
      .orderBy("shortName", "desc");
    if (this.lastItem) {
      query = query.startAfter(this.lastItem.memberCount, this.lastItem.shortName);
    }
    const snapshot = await query.limit(this.batchSize).get();
    if (snapshot.empty) {
      this.noMoreLeft = true;
      return;
    }
    const cacheItems = await ProfileCache.getProfilesBySnapshot(snapshot);
    if (cacheItems === null) return;
    const newResults = snapshot.docs.map((doc, idx) => ({
      orgId: doc.id as string,
      profileCache: cacheItems[idx]
    }));
    this.lastItem = {
      memberCount: newResults[newResults.length - 1].profileCache.memberCount,
      shortName: newResults[newResults.length - 1].profileCache.shortName,
    }
    this.searchResults = [...this.searchResults, ...newResults];
  }
}

export class SearchManager {
  static orgMappings: Record<string, {
    shortName: string;
    fullName: string | null;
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
    const keysWithDistances = Object.entries(this.orgMappings).map(([orgId, { shortName, bio, fullName }]) => {
      const fullNameScore = fuzzy(search, fullName ?? "");
      const bioScore = fuzzy(search, bio ?? "");
      const shortNameScore = fuzzy(search, shortName);
      return {
        orgId,
        score: 0.4 * fullNameScore + 0.3 * shortNameScore + 0.3 * bioScore,
      };
    }).filter((item) => item.score > threshold) ;
    keysWithDistances.sort((a, b) => b.score - a.score);
    // firestore restriction of 30 for "in" query
    return keysWithDistances.slice(0, 30).map((item) => item.orgId);
  };

  static fetchOrgsByFilter = async (tagFilter: string): Promise<{ orgId: string, profileCache: ProfileCacheItem }[]> => {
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

  static fetchOrgsByQuery = async (search: string): Promise<{ orgId: string, profileCache: ProfileCacheItem }[]> => {
    if (search === "") return [];

    const orgIds = this.getIdsWithSimilarityThreshold(search, 0.4);
    if (orgIds.length === 0) return [];

    const profiles = await ProfileCache.getProfilesByIds(orgIds);
    if (profiles === null) return [];

    return orgIds.map((orgId, index) => ({
      orgId,
      profileCache: profiles[index]
    }));
  };
};
