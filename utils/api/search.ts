import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { BasePostExternalProps, FeedFilter, FeedFilterChoice, GathrPostData } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import { distance } from "fastest-levenshtein";

export class SearchManager {
  static orgNameMappings: { [key: string]: string } = {};
  private static isPreloaded = false;
  static firestore = getFirestore();

  static preloadOrgNames = async () => {
    if (this.isPreloaded) return;
    const doc = await this.firestore.collection("allOrgs").doc("allOrgs").get();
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

  // static fetchOrgs = async (search: string): Promise<InstagramProfileCache[] | null> => {
  //   if (search === "") return [];
  //   const igIds = this.getIdsWithSimilarityThreshold(search, 5);
  //   return await InstagramProfileCache.getProfilesByIds(igIds);
  // }

  static fetchOrgs = async (search: string): Promise<{ igId: string, profileCache: InstagramProfileCache }[]> => {
    if (search === "") return [];
    
    const igIds = this.getIdsWithSimilarityThreshold(search, 5);
    
    const profiles = await InstagramProfileCache.getProfilesByIds(igIds);
    
    return igIds.map((igId, index) => ({
      igId,
      profileCache: profiles[index]
    }));
  }
  
}