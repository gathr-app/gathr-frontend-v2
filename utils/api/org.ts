import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { InstagramProfileCache } from "../cache";
import { handleError } from "../helpers";
import { BasePostExternalProps, GathrPostData, IgProfileCacheItem } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

const qrcode = require("qrcode-generator");

export const updateOrg = async (obj: {[key: string]: any }): Promise<boolean> => {
  const functions = getFunctions();
  const updateOrgFunc = httpsCallable(functions, "updateOrg");
  try {
    await updateOrgFunc(obj);
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const saveFormResponsesManual = async (formId: string): Promise<boolean> => {
  const functions = getFunctions();
  const saveFormResponsesManualFunc = httpsCallable(functions, "saveFormResponsesManual");
  try {
    await saveFormResponsesManualFunc({ formId });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const getNamesForEmails = async (emails: string[]): Promise<(string | null)[] | null> => {
  const functions = getFunctions();
  const getNamesForEmailsFunc = httpsCallable(functions, "getNamesForEmails");
  try {
    const res = await getNamesForEmailsFunc({ emails });
    return res.data as string[];
  } catch (error) {
    handleError(error);
    return null;
  }
};

export const sendAnalyticsMail = async (title: string, email: string, csvContent: string): Promise<boolean> => {
  try {
    const functions = getFunctions();
    const sendMail = httpsCallable(functions, "sendMail");
    await sendMail({
      mode: "attendance",
      title: title,
      csvContent: csvContent,
    });
    return true;
  } catch (err) {
    handleError(err);
    return false;
  }
};

export class JoinedOrgLoader {
  static orgs: IgProfileCacheItem[] = [];
  static orgIds: string[] = [];
  static batchSize = 5;
  static noMoreLeft = false;
  static isLoading = false;
  static lastDate: FirebaseFirestoreTypes.Timestamp | null = null;
  static firestore = getFirestore();
  static email: string | null = null;

  static setEmail = (email: string) => {
    this.email = email;
  }

  static reset = () => {
    this.orgs.length = 0;
    this.orgIds.length = 0;
    this.noMoreLeft = false;
    this.isLoading = false;
    this.lastDate = null;
  }

  static loadOrgs = async () => {
    if (this.email === null) throw new Error("Email not set");
    if (this.noMoreLeft || this.isLoading) return;
    this.isLoading = true;

    try {
      let query: FirebaseFirestoreTypes.Query;
      query = this.firestore.collection("memberMappings").where("by", "==", this.email).orderBy("at");
      if (this.lastDate) {
        query = query.startAfter(this.lastDate);
      }
      const snapshot = await query.limit(this.batchSize).get();
      if (snapshot.empty) {
        this.noMoreLeft = true;
        return;
      }
      const ids = snapshot.docs.map((doc) => doc.data().on as string);
      const orgPromises: Promise<IgProfileCacheItem[] | null>[] = [];
      for (let i = 0; i < ids.length; i = i + 30) {
        const idChunk = ids.slice(i, i + 30);
        orgPromises.push(InstagramProfileCache.getProfilesByIds(idChunk));
      }
      const orgData = await Promise.all(orgPromises);
      this.lastDate = snapshot.docs[snapshot.docs.length - 1].data().at;
      this.orgs = [...this.orgs, ...orgData.filter((item) => item !== null).flat()];
      this.orgIds = [...this.orgIds, ...ids];
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};
