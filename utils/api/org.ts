import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { RsvpCache, MemberListCache, ProfileCache, VideoCreatorThumbnailCache } from "../cache";
import { formatDateLocal, formatDateIsoLocal, getSemesterDates, handleError } from "../helpers";
import { RsvpMapping, AttendancePerson, RsvpStatus, GathrPostData, ProfileCacheItem, AttendanceMapping, IgGathrPostData, MediaUploadItem, MediaUrlItem, GathrPostOccurrence } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";
import auth from "@react-native-firebase/auth";
import { getStorage } from "@react-native-firebase/storage";
import * as Crypto from "expo-crypto";
import { IgPostLoader } from "./instagram";
import { Image } from "expo-image";
import { appConstants } from "../constants";

export const setLicensedOrgClaimsIfPresent = async (targetOrgId?: string): Promise<boolean> => {
  const functions = getFunctions();
  const setOrgClaimsIfPresentFunc = httpsCallable(functions, "setLicensedOrgClaimsIfPresent");
  try {
    await setOrgClaimsIfPresentFunc({ targetOrgId });
    return true;
  } catch {
    return false; // error expected if not an org
  }
};

export const setNonLicensedOrgClaims = async (tok: string): Promise<boolean> => {
  const functions = getFunctions();
  const setOrgClaimsIfPresentFunc = httpsCallable(functions, "setNonLicensedOrgClaims");
  try {
    await setOrgClaimsIfPresentFunc({ tok });
    return true;
  } catch (error) {
    handleError(error);
    return false;
  }
};

export const updateOrg = async (obj: {[key: string]: any }): Promise<boolean> => { // eslint-disable-line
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

export const updatePoints = async (docId: string, points: number): Promise<boolean> => {
  const functions = getFunctions();
  const updatePointsFunc = httpsCallable(functions, "updatePoints");
  try {
    await updatePointsFunc({ docId, points });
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

export const sendAnalyticsMail = async (title: string, csvContent: string): Promise<boolean> => {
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
  static orgs: ProfileCacheItem[] = [];
  static orgIds: string[] = [];
  static batchSize = 12;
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
      const orgPromises: Promise<ProfileCacheItem[] | null>[] = [];
      for (let i = 0; i < ids.length; i = i + 30) {
        const idChunk = ids.slice(i, i + 30);
        orgPromises.push(ProfileCache.getProfilesByIds(idChunk));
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

interface AttendanceAnalyticsIndividualHandlerDetails {
  startDate: number;
  endDate: number;
  location: string;
};

class AttendanceAnalyticsIndividualHandler {

  firestore: FirebaseFirestoreTypes.Module;
  postId: string;
  occurrenceId: number;
  details: AttendanceAnalyticsIndividualHandlerDetails;
  rsvpMappings: RsvpMapping[];
  additionalDataAllKeysSet: Set<string>;
  rsvpStatuses: Record<RsvpStatus, number>;
  memberPresent: number;
  memberAbsent: number;
  guestPresent: number;
  guestAbsent: number;
  attendanceList: AttendancePerson[];
  isLoaded: boolean;

  constructor(postId: string, occurrenceId: number, rsvpMappings: RsvpMapping[], details: AttendanceAnalyticsIndividualHandlerDetails) {
    this.firestore = getFirestore();
    this.postId = postId;
    this.occurrenceId = occurrenceId;
    this.details = details;
    this.rsvpMappings = rsvpMappings;
    this.additionalDataAllKeysSet = new Set();
    this.rsvpStatuses = {
      accepted: 0,
      declined: 0,
      tentative: 0,
      notResponded: 0,
      notInvited: 0,
    };
    this.memberPresent = 0;
    this.memberAbsent = 0;
    this.guestPresent = 0;
    this.guestAbsent = 0;
    this.attendanceList = [];
    this.isLoaded = false;
  };

  private getShowedUp = async () => {
    try {
      const snapshot = await this.firestore
        .collection("attendanceMappings")
        .where("on", "==", this.postId)
        .where("occurrenceId", "==", this.occurrenceId)
        .orderBy("at", "desc")
        .get();
      const resp: AttendanceMapping[] = [];
      const emailSet = new Set<string>();
      for (const doc of snapshot.docs) {
        const attData = doc.data() as AttendanceMapping;
        if (!emailSet.has(attData.by)) {
          resp.push(attData);
        }
        emailSet.add(attData.by);
      }
      return resp;
    } catch (error) {
      handleError(error);
      return null;
    }
  };

  load = async (shouldRefresh: boolean = false) => {
    if (!shouldRefresh && this.isLoaded) return;
    const memberList = await MemberListCache.getMemberList();
    const memberSet = new Set(memberList);
    const showedUpList = await this.getShowedUp();
    if (showedUpList === null) return;
    const allEmails = Array.from(new Set([
      ...memberList,
      ...this.rsvpMappings.map((r) => r.by),
      ...showedUpList.map((showedUpItem) => showedUpItem.by)
    ]));
    const formEmailNameMappings: Record<string, string> = {};
    const formAdditionalDataMappings: Record<string, Record<string, string | string[]> | null> = {};
    this.additionalDataAllKeysSet = new Set<string>();
    for (let i = 0; i < showedUpList.length; i++) {
      formEmailNameMappings[showedUpList[i].by] = showedUpList[i].byName;
      const additionalDataItem = showedUpList[i].additionalData;
      if (additionalDataItem) {
        formAdditionalDataMappings[showedUpList[i].by] = additionalDataItem;
        Object.keys(additionalDataItem).forEach((item) => {
          this.additionalDataAllKeysSet.add(item);
        });
      } else {
        formAdditionalDataMappings[showedUpList[i].by] = null
      }
    }
    const allNames = await getNamesForEmails(allEmails);
    if (allNames === null) return;
    const emailNameMapping: Record<string, string> = {};
    for (let i = 0; i < allNames.length; i++) {
      const targetName = allNames[i];
      if (targetName === null) {
        emailNameMapping[allEmails[i]] = formEmailNameMappings[allEmails[i]];
      } else {
        emailNameMapping[allEmails[i]] = targetName;
      }
    }
    const emailToRsvp: Record<string, RsvpStatus> = {};
    const rsvpStatuses = {
      accepted: 0,
      declined: 0,
      tentative: 0,
      notResponded: 0,
      notInvited: 0,
    };
    this.rsvpMappings.forEach((r) => {
      emailToRsvp[r.by] = r.status;
      rsvpStatuses[r.status] += 1;
    });
    let memberPresent = 0;
    let memberAbsent = 0;
    let guestPresent = 0;
    let guestAbsent = 0;
    const analyticsList: AttendancePerson[] = showedUpList.map((showedUpItem) => {
      const email = showedUpItem.by;
      const name = emailNameMapping[email];
      const isMember = memberSet.has(email);
      const status = emailToRsvp[email] ?? "notInvited";
      const res = {
        email: email,
        name: name,
        showedUp: true,
        showedUpTime: new Date(showedUpItem.at),
        rsvpStatus: status,
        isMember: isMember,
        additionalData: formAdditionalDataMappings[email],
      } as AttendancePerson;
      if (isMember) {
        memberPresent += 1;
      } else {
        guestPresent += 1;
      }
      memberSet.delete(email);
      delete emailToRsvp[email];
      return res;
    });
    analyticsList.push(
      ...Array.from(memberSet).map((email) => {
        const name = emailNameMapping[email];
        const res: AttendancePerson = {
          email: email,
          name: name,
          showedUp: false,
          showedUpTime: null,
          rsvpStatus: emailToRsvp[email] ?? "notInvited",
          isMember: true,
          additionalData: {},
        };
        memberAbsent += 1;
        delete emailToRsvp[email];
        return res;
      })
    );
    analyticsList.push(
      ...Object.entries(emailToRsvp).map(([key, val]) => {
        guestAbsent += 1;
        const name = emailNameMapping[key];
        return {
          email: key,
          name: name,
          showedUp: false,
          showedUpTime: null,
          rsvpStatus: val,
          isMember: false,
          additionalData: {},
        } as AttendancePerson;
      })
    );
    this.attendanceList = analyticsList;
    this.rsvpStatuses = rsvpStatuses;
    this.memberPresent = memberPresent;
    this.memberAbsent = memberAbsent;
    this.guestPresent = guestPresent;
    this.guestAbsent = guestAbsent;
    this.isLoaded = true;
  };

  constructCsv = (options?: {
    additionalDataAllKeysFullList?: string[];
    title?: string;
    header?: boolean;
    includeStartDate?: boolean;
  }): string => {
    const escapeCsvValue = (value: unknown) => `"${String(value).replace(/"/g, '""')}"`;
    const rsvpTextMappings = {
      accepted: "Accepted",
      declined: "Declined",
      tentative: "Tentative",
      notResponded: "Not Responded",
      notInvited: "No RSVP",
    };
    const additionalDataAllKeysList = options?.additionalDataAllKeysFullList ?? Array.from(this.additionalDataAllKeysSet);
    const includeStartDate = options?.includeStartDate ?? false;
    const formatAdditionalDataItem = (item: Record<string, string | string[]>): string => {
      if (!additionalDataAllKeysList) return "";
      return "," + additionalDataAllKeysList.map((key) => escapeCsvValue(item[key] ?? "N/A")).join();
    };
    let csvContent = options?.header === false ? "" : `${options?.title ? "Event," : ""}${includeStartDate ? "Start Date," : ""}Email,Name,RSVP,Member Status,Showed Up,Show-Up Time${additionalDataAllKeysList ? "," + additionalDataAllKeysList.join() : ""}\n`;
    this.attendanceList.forEach((attendancePerson) => {
      csvContent += `${options?.title ? `${escapeCsvValue(options.title)},` : ""}${includeStartDate ? `${escapeCsvValue(formatDateIsoLocal(this.details.startDate))},` : ""}${attendancePerson.email},${escapeCsvValue(attendancePerson.name)},${rsvpTextMappings[attendancePerson.rsvpStatus]},${attendancePerson.isMember ? "Member" : "Guest"},${attendancePerson.showedUp ? "Yes" : "No"},"${attendancePerson.showedUpTime ? formatDateLocal(attendancePerson.showedUpTime) : "N/A"}"${formatAdditionalDataItem(attendancePerson.additionalData)}\n`;
    });
    return csvContent;
  };
}

export class AttendanceAnalyticsHandler {
  private static handlers: Record<string, AttendanceAnalyticsIndividualHandler> = {};
  private static firestore = getFirestore();
  private static orgId: string;
  static semesterMappings: Record<string, { gathrPostData: GathrPostData, rsvpMappings: RsvpMapping[] }[]> = {};
  static stats: Record<string, {
    eventCount: number;
    accepted: number;
    declined: number;
    tentative: number;
    notResponded: number;
    memberPresent: number;
    memberAbsent: number;
    guestPresent: number;
    guestAbsent: number;
  }> = {};

  static clear() {
    this.handlers = {};
    this.semesterMappings = {};
    this.stats = {};
  }

  static setCredentials = (orgId: string) => {
    this.orgId = orgId;
  };

  static createOrUpdateCachedHandlers = (post: GathrPostData, rsvpMappings: RsvpMapping[]) => {
    const postId = post.docId;
    const occurrences = post.occurrences;
    const occurrenceMap: Record<number, RsvpMapping[]> = {};
    occurrences.forEach((o) => { occurrenceMap[o.occurrenceId] = []; });
    rsvpMappings.forEach((r) => {
      if (Object.hasOwn(occurrenceMap, r.occurrenceId)) {
        occurrenceMap[r.occurrenceId].push(r);
      }
    });
    const rsvpMappingByOccurrence = occurrences.map((o) => [o, occurrenceMap[o.occurrenceId]]  as [GathrPostOccurrence, RsvpMapping[]]);
    return rsvpMappingByOccurrence.map(([{ occurrenceId, startDate, endDate, location }, filteredRsvpMappings]) => {
      const handlerKey = `${postId}-${occurrenceId}`;
      const handlerDetails = { startDate, endDate, location };
      if (Object.hasOwn(this.handlers, handlerKey)) {
        this.handlers[handlerKey].rsvpMappings = filteredRsvpMappings;
        this.handlers[handlerKey].details = handlerDetails;
        return this.handlers[handlerKey];
      } else {
        const newHandler = new AttendanceAnalyticsIndividualHandler(postId, occurrenceId, filteredRsvpMappings, handlerDetails);
        this.handlers[handlerKey] = newHandler;
        return newHandler;
      }
    });
  };

  static getHandlersFromRemote = async (post: GathrPostData) => {
    const rsvpMappings = await RsvpCache.getFullRsvpMappings(post.docId, true);
    return this.createOrUpdateCachedHandlers(post, rsvpMappings);
  }

  static loadAll = async (semester: string, shouldRefresh: boolean = false) => {
    const { start, end } = getSemesterDates(semester);
    const snapshot = await this.firestore.collection("posts")
      .where("orgId", "==", this.orgId)
      .where("startDate", ">=", start.getTime())
      .where("startDate", "<=", end.getTime())
      .get()
    const gathrPosts = snapshot.docs.map((doc) => ({
      ...doc.data(),
      docId: doc.id,
    } as GathrPostData));
    gathrPosts.sort((a, b) => b.startDate - a.startDate);
    const rsvpMappingPromises = gathrPosts.map((post) => RsvpCache.getFullRsvpMappings(post.docId, true));
    const rsvpMappingsList = await Promise.all(rsvpMappingPromises);
    const combinedPostsAndRsvps = gathrPosts.map((gathrPostData, idx) => ({
      gathrPostData: gathrPostData,
      rsvpMappings: rsvpMappingsList[idx],
    }));
    this.semesterMappings[semester] = combinedPostsAndRsvps;
    this.stats[semester] = {
      eventCount: 0,
      accepted: 0,
      declined: 0,
      tentative: 0,
      notResponded: 0,
      memberPresent: 0,
      memberAbsent: 0,
      guestPresent: 0,
      guestAbsent: 0,
    };
    const promises: Promise<void>[] = [];
    combinedPostsAndRsvps.forEach(async (postAndRsvps) => {
      const handlers = this.createOrUpdateCachedHandlers(postAndRsvps.gathrPostData, postAndRsvps.rsvpMappings);
      handlers.forEach((handler) => {
        const promise = handler.load(shouldRefresh).then(() => {
          this.stats[semester].accepted += handler.rsvpStatuses.accepted;
          this.stats[semester].declined += handler.rsvpStatuses.declined;
          this.stats[semester].tentative += handler.rsvpStatuses.tentative;
          this.stats[semester].notResponded += handler.rsvpStatuses.notResponded;
          this.stats[semester].memberPresent += handler.memberPresent;
          this.stats[semester].memberAbsent += handler.memberAbsent;
          this.stats[semester].guestPresent += handler.guestPresent;
          this.stats[semester].guestAbsent += handler.guestAbsent;
        });
        promises.push(promise);
      })
    });
    await Promise.all(promises);
  };

  static constructFullCsv = (semester: string): string => {
    const titlesAndHandlers = this.semesterMappings[semester].map((postAndRsvpData) => ({
      title: postAndRsvpData.gathrPostData.title,
      handlers: this.createOrUpdateCachedHandlers(postAndRsvpData.gathrPostData, postAndRsvpData.rsvpMappings),
    }));
    const additionalDataAllKeysFullSet = new Set<string>();
    titlesAndHandlers.forEach(({ handlers }) => {
      handlers.forEach((handler) => {
        Array.from(handler.additionalDataAllKeysSet).forEach((val) => {
          additionalDataAllKeysFullSet.add(val);
        });
      })
    });
    const additionalDataAllKeysFullList = Array.from(additionalDataAllKeysFullSet);
    const includeStartDate = titlesAndHandlers.some(({ handlers }) => handlers.length > 1);
    let csvContent = "";
    let header = true;
    titlesAndHandlers.forEach(({ title, handlers }) => {
      handlers.forEach((handler) => {
        csvContent += handler.constructCsv({ additionalDataAllKeysFullList, title, header, includeStartDate });
        header = false;
      });
    });
    return csvContent;
  };
};

export class CreatedPostLoader {
  static lastDate: FirebaseFirestoreTypes.Timestamp | null = null;
  static noMoreLeft = false;
  static batchSize = 9;
  static postData: IgGathrPostData[] = [];
  static isLoading = false;
  static firestore = getFirestore();
  static orgId: string | null = null;

  static clearPosts() {
    this.lastDate = null;
    this.noMoreLeft = false;
    this.postData.length = 0;
    this.isLoading = false;
  }

  static reset() {
    this.clearPosts();
    this.orgId = null;
  }

  static setCredentials = (orgId: string) => {
    this.orgId = orgId;
  };

  static async getPosts() {
    try {
      if (this.noMoreLeft || this.isLoading) { return; }
      this.isLoading = true;
      if (this.orgId === null) { return; }
      let query = this.firestore.collection("posts").where("orgId", "==", this.orgId).orderBy("createdAt", "desc");
      if (this.lastDate) {
        query = query.startAfter(this.lastDate);
      }
      query = query.limit(this.batchSize + 1);
      const snapshot = await query.get();
      if (snapshot.docs.length <= this.batchSize) {
        this.noMoreLeft = true;
        if (snapshot.docs.length === 0) { return; }
      }
      const postPromises: Promise<IgGathrPostData>[] = snapshot.docs.slice(0, this.noMoreLeft ? snapshot.docs.length : -1).map(async (doc) => {
        const postData = {
          ...doc.data(),
          docId: doc.id,
        } as GathrPostData;
        const rsvpMappings = await RsvpCache.getFullRsvpMappings(doc.id);
        return { igPostData: null, gathrPostData: postData, rsvpMappings: rsvpMappings };
      });
      const postItems = await Promise.all(postPromises);
      this.lastDate = postItems[postItems.length - 1].gathrPostData!.createdAt!;
      this.postData = [...this.postData, ...postItems];
    } catch (error) {
      handleError(error);
    } finally {
      this.isLoading = false;
    }
  };
};

export class FileUploadManager {
  static MAX_MEDIA_COUNT = 20;
  private static storage = getStorage();
  static selectedMedia: MediaUploadItem[] = []; // may be either local or remote URIs
  private static isUploading = false;
  private static indicesLeft = this.newArr();
  static _uuidOrder: string[] = [];
  private static cancelSilently = false;

  private static getStorageIdx = (target?: number) => {
    if (this.indicesLeft.length === 0) throw new Error("No indices left to pop");
    if (target) {
      const idx = this.indicesLeft.indexOf(target);
      if (idx === -1) {
        throw new Error("The storage index does not exist");
      }
      this.indicesLeft.splice(idx, 1);
      return target;
    }
    return this.indicesLeft.shift()!;
  };

  private static newArr() { return [...Array(this.MAX_MEDIA_COUNT).keys()]; };

  static getMediaItemsAfterSorting = () => {
    const orderMap = new Map<string, number>();
    FileUploadManager._uuidOrder.forEach((_uuid, idx) => orderMap.set(_uuid, idx));
    return [...this.selectedMedia].sort((a, b) => {
      const aIndex = orderMap.get(a._uuid) ?? Infinity;
      const bIndex = orderMap.get(b._uuid) ?? Infinity;
      return aIndex - bIndex;
    });
  };

  static presetMediaItems = (mediaItems: MediaUrlItem[], assumeCompleted: boolean) => {
    const mediaItems_ = mediaItems.slice(0, this.MAX_MEDIA_COUNT);
    if (mediaItems_.length === 0) throw new Error("No media URLs provided");
    this.indicesLeft = this.newArr();
    this.selectedMedia.length = 0;
    this._uuidOrder.length = 0;

    for (const mediaItem of mediaItems_) {
      const _uuid = Crypto.randomUUID();
      this.selectedMedia.push({
        uri: mediaItem.url,
        renderUri: mediaItem.thumbUrl,
        type: mediaItem.type,
        width: mediaItem.width,
        height: mediaItem.height,
        uploadStatus: assumeCompleted ? "completed" : "idle",
        uploadPercentage: assumeCompleted ? 1 : 0,
        uploadTask: null,
        storageIdx: this.getStorageIdx(mediaItem.storageIdx),
        _uuid
      });
      this._uuidOrder.push(_uuid);
    }
  };

  static addMediaItem = async (uri: string, type: "image" | "video"): Promise<boolean> => {
    if (this.selectedMedia.length >= this.MAX_MEDIA_COUNT) { return false; }
    const _uuid = Crypto.randomUUID();
    let thumbUri = uri;
    if (type === "video") {
      const thumb = await VideoCreatorThumbnailCache.getThumbnail(uri);
      thumbUri = thumb.uri;
    }
    await Image.prefetch(thumbUri);
    const thumbSource = await Image.loadAsync(thumbUri);
    this._uuidOrder.push(_uuid);
    this.selectedMedia.push({
      uri,
      renderUri: thumbUri,
      type: type,
      width: thumbSource.width,
      height: thumbSource.height,
      uploadStatus: "idle",
      uploadPercentage: 0,
      uploadTask: null,
      storageIdx: this.getStorageIdx(),
      _uuid
    });
    return true;
  };

  static removeMediaItem = (idx: number) => {
    if (idx < 0 || idx >= this.selectedMedia.length) throw new Error("Index out of bounds");
    const storageIdx = this.selectedMedia[idx].storageIdx;
    const _uuid = this.selectedMedia[idx]._uuid;
    this.indicesLeft.push(storageIdx);
    this.selectedMedia.splice(idx, 1);
    this._uuidOrder = this._uuidOrder.filter((u) => u !== _uuid);
  };

  static startUploadMediaJob = async (orgId: string, handlers: { onEachUpdate: () => void }) => {
    if (this.isUploading) return;
    this.isUploading = true;
    const storageUploadTaskPromises = this.selectedMedia.map(async (mediaItem) => {
      if (mediaItem.uploadStatus === "completed") { return null; }
      const response = await fetch(mediaItem.uri);
      if (!response.ok) {
        throw new Error("Failed to fetch image from mediaUrl");
      }
      const blob = await response.blob();
      const task = [this.storage.ref(`temppost/${orgId}/${mediaItem.type}_${mediaItem.storageIdx}`).put(blob)];
      let blob2: Blob | null = null;
      if (mediaItem.type === "video") {
        const response2 = await fetch(mediaItem.renderUri);
        if (!response2.ok) {
          throw new Error("Failed to fetch image from mediaUrl");
        }
        blob2 = await response2.blob();
        if (blob.size > appConstants.VIDEO_UPLOAD_MAX_MB * 1024 * 1024) {
          mediaItem.uploadStatus = "error";
          handleError(`This file is over the limit of ${appConstants.VIDEO_UPLOAD_MAX_MB} MB; please remove it!`);
          return null;
        }
        task.push(this.storage.ref(`temppost/${orgId}/thumb_video_${mediaItem.storageIdx}`).put(blob2))
      } else {
        if (blob.size > appConstants.IMAGE_UPLOAD_MAX_MB * 1024 * 1024) {
          mediaItem.uploadStatus = "error";
          handleError(`This file is over the limit of ${appConstants.IMAGE_UPLOAD_MAX_MB} MB; please remove it!`);
          return null;
        }
      }
      return () => task;
    });
    let storageUploadTasks;
    try {
      storageUploadTasks = await Promise.all(storageUploadTaskPromises);
    } catch (error) {
      handleError(error);
      this.selectedMedia.forEach((item) => {
        if (item.uploadStatus === "idle") {
          item.uploadStatus = "error";
        }
      });
      handlers.onEachUpdate();
      this.isUploading = false;
      return;
    }
    let uploadError: string | null = null;
    const completionPromises = storageUploadTasks.map(async (taskSnapshotGetter, idx) => {
      if (taskSnapshotGetter === null) {
        return;
      }
      const tasks = taskSnapshotGetter();
      this.selectedMedia[idx].uploadTask = tasks;
      this.selectedMedia[idx].uploadStatus = "uploading";
      const bytesTransferred = Array(tasks.length).fill(0);
      const totalBytes = Array(tasks.length).fill(0);
      handlers.onEachUpdate();
      tasks.forEach((task, subIdx) => {
        task.on("state_changed", (snapshot) => {
          bytesTransferred[subIdx] = snapshot.bytesTransferred;
          totalBytes[subIdx] = snapshot.totalBytes;
          this.selectedMedia[idx].uploadPercentage = bytesTransferred.reduce((acc, curr) => acc + curr, 0) / totalBytes.reduce((acc, curr) => acc + curr, 0);
          this.selectedMedia[idx].uploadStatus = "uploading";
          handlers.onEachUpdate();
        }, (err) => {
          if (!uploadError) {
            uploadError = err.message;
          }
          tasks.forEach((task_) => { task_.cancel(); });
          this.selectedMedia[idx].uploadStatus = "error";
          handlers.onEachUpdate();
        });
      });
      const taskResults = await Promise.all(tasks);
      if (taskResults.every((taskRes) => taskRes.state === "success")) {
        this.selectedMedia[idx].uploadStatus = "completed";
        handlers.onEachUpdate();
      }
    });
    await Promise.allSettled(completionPromises);
    if (uploadError && !this.cancelSilently) {
      handleError(uploadError);
    }
    this.isUploading = false;
  };

  static isUploadReady() {
    return this.selectedMedia.length > 0 && this.selectedMedia.filter((item) => item.uploadTask !== null).every((item) => item.uploadStatus === "completed");
  };

  static getUploadFileNames() {
    return this.getMediaItemsAfterSorting().map((item) => ({
      name: `${item.type}_${item.storageIdx}`,
      width: item.width,
      height: item.height,
      ignoreFileMove: item.uploadTask === null,
    }));
  };

  static reset() {
    this.isUploading = false;
    this.indicesLeft = this.newArr();
    this.selectedMedia.length = 0;
    this._uuidOrder.length = 0;
  };

  static terminateAllUploads() {
    for (let i = 0; i < this.selectedMedia.length; i++) {
      const mediaItem = this.selectedMedia[i];
      this.cancelSilently = true;
      if (mediaItem.uploadTask) {
        Promise.allSettled(mediaItem.uploadTask.map((task_) => task_.cancel())).then(() => { this.cancelSilently = false; });
        mediaItem.uploadStatus = "idle";
        mediaItem.uploadPercentage = 0;
        mediaItem.uploadTask = null;
      }
    }
    this.reset();
  };
};

export const propagatePostUpdate = (mode: "create" | "update" | "delete", targetField: "mediaId" | "docId", targetValue: string, updatedPost: Partial<IgGathrPostData>) => {
  IgPostLoader.postData = IgPostLoader.postData.map((post) => {
    if (post.gathrPostData?.[targetField] === targetValue) {
      return {
        ...post,
        ...updatedPost,
      };
    }
    return post;
  });
  if (mode === "update") {
    CreatedPostLoader.postData = CreatedPostLoader.postData.map((post) => {
      if (post.gathrPostData?.[targetField] === targetValue) {
        return {
          ...post,
          ...updatedPost,
        };
      }
      return post;
    });
  } else if (mode === "create") {
    CreatedPostLoader.postData = [
      {
        igPostData: null,
        gathrPostData: null,
        rsvpMappings: null,
        ...updatedPost,
      },
      ...CreatedPostLoader.postData,
    ];
  } else if (mode === "delete") {
    CreatedPostLoader.postData = CreatedPostLoader.postData.filter((post) => post.gathrPostData?.[targetField] !== targetValue);
  }
}