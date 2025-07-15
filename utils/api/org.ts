import { FirebaseFirestoreTypes, getFirestore } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes, getStorage } from "@react-native-firebase/storage";
import { AttendanceCache, MemberListCache, ProfileCache } from "../cache";
import { formatDateLocal, getSemesterDates, handleError } from "../helpers";
import { AttendanceItem, AttendancePerson, AttendanceStatus, GathrPostData, ProfileCacheItem, ShowedUpItem } from "../interfaces";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

export const setOrgClaimsIfPresent = async (): Promise<boolean> => {
  const functions = getFunctions();
  const setOrgClaimsIfPresentFunc = httpsCallable(functions, "setOrgClaimsIfPresent");
  try {
    await setOrgClaimsIfPresentFunc();
    return true;
  } catch {
    return false; // error expected if not an org
  }
};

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

class FormResponseIndividualHandler {

  firestore: FirebaseFirestoreTypes.Module;
  attendanceItem: AttendanceItem;
  additionalDataAllKeysSet: Set<string>;
  memberPresent: number;
  memberAbsent: number;
  guestPresent: number;
  guestAbsent: number;
  attendanceList: AttendancePerson[];
  isLoaded: boolean;

  constructor(attendanceItem: AttendanceItem) {
    this.firestore = getFirestore();
    this.attendanceItem = attendanceItem;
    this.additionalDataAllKeysSet = new Set();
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
        .collection("formResponses")
        .where("formId", "==", this.attendanceItem.formId)
        .orderBy("createdAt", "desc")
        .get();
      const resp: ShowedUpItem[] = [];
      const emailSet = new Set<string>();
      for (const doc of snapshot.docs) {
        const data = doc.data();
        const formData: ShowedUpItem = {
          email: data.email,
          timestamp: data.createdAt,
          name: data.name,
        };
        if (data.additionalData) {
          formData.additionalData = data.additionalData;
        }
        if (!emailSet.has(formData.email)) {
          resp.push(formData);
        }
        emailSet.add(formData.email);
      }
      return resp;
    } catch (error) {
      handleError(error);
      return null;
    }
  };

  updatePoints = (points: number) => {
    this.attendanceItem.points = points;
  };

  refreshIfNeeded = async () => {
    if (this.isLoaded) return;
    await this.refresh();
  };

  refresh = async () => {
    const memberList = await MemberListCache.getMemberList();
    const memberSet = new Set(memberList);
    await saveFormResponsesManual(this.attendanceItem.formId);
    const showedUpList = await this.getShowedUp();
    if (showedUpList === null) return;
    const allEmails = Array.from(new Set([
      ...memberList,
      ...this.attendanceItem.accepted,
      ...this.attendanceItem.declined,
      ...this.attendanceItem.tentative,
      ...this.attendanceItem.notResponded,
      ...showedUpList.map((showedUpItem) => showedUpItem.email)
    ]));
    const formEmailNameMappings: Record<string, string> = {};
    const formAdditionalDataMappings: Record<string, Record<string, string | string[]> | null> = {};
    this.additionalDataAllKeysSet = new Set<string>();
    for (let i = 0; i < showedUpList.length; i++) {
      formEmailNameMappings[showedUpList[i].email] = showedUpList[i].name;
      const additionalDataItem = showedUpList[i].additionalData;
      if (additionalDataItem) {
        formAdditionalDataMappings[showedUpList[i].email] = additionalDataItem;
        Object.keys(additionalDataItem).forEach((item) => {
          this.additionalDataAllKeysSet.add(item);
        });
      } else {
        formAdditionalDataMappings[showedUpList[i].email] = null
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
    const rsvpMappings: Record<string, AttendanceStatus> = {}
    const constructRsvpMapping = (arr: string[], attendanceStatus: AttendanceStatus) => {
      arr.forEach((email) => {
        rsvpMappings[email] = attendanceStatus;
      });
    };
    constructRsvpMapping(this.attendanceItem.accepted, "accepted");
    constructRsvpMapping(this.attendanceItem.declined, "declined");
    constructRsvpMapping(this.attendanceItem.tentative, "tentative");
    constructRsvpMapping(this.attendanceItem.notResponded, "notResponded");
    let memberPresent = 0;
    let memberAbsent = 0;
    let guestPresent = 0;
    let guestAbsent = 0;
    const analyticsList: AttendancePerson[] = showedUpList.map((showedUpItem) => {
      const email = showedUpItem.email;
      const name = emailNameMapping[email];
      const isMember = memberSet.has(email);
      const rsvp = rsvpMappings[email] ?? "notInvited";
      const res = {
        email: email,
        name: name,
        showedUp: true,
        showedUpTime: showedUpItem.timestamp,
        attendanceStatus: rsvp,
        isMember: isMember,
        additionalData: formAdditionalDataMappings[email],
      } as AttendancePerson;
      if (isMember) {
        memberPresent += 1;
      } else {
        guestPresent += 1;
      }
      memberSet.delete(email);
      delete rsvpMappings[email];
      return res;
    });
    analyticsList.push(
      ...Array.from(memberSet).map((email) => {
        const rsvp = rsvpMappings[email] ?? "notInvited";
        const name = emailNameMapping[email];
        const res: AttendancePerson = {
          email: email,
          name: name,
          showedUp: false,
          showedUpTime: null,
          attendanceStatus: rsvpMappings[email] ?? "notInvited",
          isMember: true,
          additionalData: {},
        };
        memberAbsent += 1;
        delete rsvpMappings[email];
        return res;
      })
    );
    analyticsList.push(
      ...Object.entries(rsvpMappings).map(([key, val]) => {
        guestAbsent += 1;
        const name = emailNameMapping[key];
        return {
          email: key,
          name: name,
          showedUp: false,
          showedUpTime: null,
          attendanceStatus: val,
          isMember: false,
          additionalData: {},
        } as AttendancePerson;
      })
    );
    this.attendanceList = analyticsList;
    this.memberPresent = memberPresent;
    this.memberAbsent = memberAbsent;
    this.guestPresent = guestPresent;
    this.guestAbsent = guestAbsent;
    this.isLoaded = true;
  };

  constructCsv = (overrideData?: {
    additionalDataAllKeysFullList: string[];
    title: string;
    header: boolean;
  }): string => {
    const escapeCsvValue = (value: unknown) => `"${String(value).replace(/"/g, '""')}"`;
    const attendanceTextMappings = {
      accepted: "Accepted",
      declined: "Declined",
      tentative: "Tentative",
      notResponded: "Not Responded",
      notInvited: "No RSVP",
    };
    const additionalDataAllKeysList = overrideData ? overrideData.additionalDataAllKeysFullList : Array.from(this.additionalDataAllKeysSet);
    const formatAdditionalDataItem = (item: Record<string, string | string[]>): string => {
      if (!additionalDataAllKeysList) return "";
      return "," + additionalDataAllKeysList.map((key) => escapeCsvValue(item[key] ?? "N/A")).join();
    };
    let csvContent = overrideData?.header === false ? "" : `${overrideData ? "Event," : ""}Email,Name,RSVP,Member Status,Showed Up,Show-Up Time${additionalDataAllKeysList ? "," + additionalDataAllKeysList.join() : ""}\n`;
    this.attendanceList.forEach((attendancePerson) => {
      csvContent += `${overrideData ? `${escapeCsvValue(overrideData.title)},` : ""}${attendancePerson.email},${escapeCsvValue(attendancePerson.name)},${attendanceTextMappings[attendancePerson.attendanceStatus]},${attendancePerson.isMember ? "Member" : "Guest"},Yes,"${attendancePerson.showedUpTime ? formatDateLocal(attendancePerson.showedUpTime) : "N/A"}"${formatAdditionalDataItem(attendancePerson.additionalData)}\n`;
    });
    return csvContent;
  };
}

export class FormResponseHandler {
  private static handlers: Record<string, FormResponseIndividualHandler> = {};
  private static firestore = getFirestore();
  private static orgId: string;
  static semesterMappings: Record<string, { gathrPostData: GathrPostData, attendanceItem: AttendanceItem }[]> = {};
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

  static setCredentials = (orgId: string) => {
    this.orgId = orgId;
  };

  static getHandlerFromAttendanceCache = (attendanceItem: AttendanceItem) => {
    if (this.handlers.hasOwnProperty(attendanceItem.formId)) {
      this.handlers[attendanceItem.formId].attendanceItem = attendanceItem;
      return this.handlers[attendanceItem.formId];
    } else {
      const handler = new FormResponseIndividualHandler(attendanceItem);
      this.handlers[attendanceItem.formId] = handler;
      return handler;
    }
  };

  static getHandlerFromRemote = async (docId: string) => {
    const attendanceItem = await AttendanceCache.fetchAttendanceItem(docId, true);
    return this.getHandlerFromAttendanceCache(attendanceItem);
  }

  static refreshAll = async (semester: string, force: boolean = false) => {
    const { start, end } = getSemesterDates(semester);
    const snapshot = await this.firestore.collection("posts")
      .where("orgId", "==", this.orgId)
      .where("startDate", ">=", start.getTime())
      .where("startDate", "<=", end.getTime())
      .get();
    const gathrPosts = snapshot.docs.map((doc) => ({
      ...doc.data(),
      docId: doc.id,
    } as GathrPostData));
    gathrPosts.sort((a, b) => b.startDate - a.startDate);
    const attendancePromises = gathrPosts.map((post) => AttendanceCache.fetchAttendanceItem(post.docId, true));
    const attendanceItems = await Promise.all(attendancePromises);
    this.semesterMappings[semester] = gathrPosts.map((gathrPostData, idx) => ({
      gathrPostData: gathrPostData,
      attendanceItem: attendanceItems[idx],
    }));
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
    const promises = attendanceItems.map(async (attendanceItem) => {
      const handler = this.getHandlerFromAttendanceCache(attendanceItem);
      if (force) {
        await handler.refresh();
      } else {
        await handler.refreshIfNeeded();
      }
      this.stats[semester].accepted += handler.attendanceItem.accepted.length;
      this.stats[semester].declined += handler.attendanceItem.declined.length;
      this.stats[semester].tentative += handler.attendanceItem.tentative.length;
      this.stats[semester].notResponded += handler.attendanceItem.notResponded.length;
      this.stats[semester].memberPresent += handler.memberPresent;
      this.stats[semester].memberAbsent += handler.memberAbsent;
      this.stats[semester].guestPresent += handler.guestPresent;
      this.stats[semester].guestAbsent += handler.guestAbsent;
    });
    await Promise.all(promises);
  };

  static constructFullCsv = (semester: string): string => {
    const titlesAndHandlers = this.semesterMappings[semester].map((postData) => ({
      title: postData.gathrPostData.title,
      handler: this.getHandlerFromAttendanceCache(postData.attendanceItem),
    }));
    let additionalDataAllKeysFullSet = new Set<string>();
    titlesAndHandlers.forEach(({ handler }) => {
      Array.from(handler.additionalDataAllKeysSet).forEach((val) => {
        additionalDataAllKeysFullSet.add(val);
      });
    });
    const additionalDataAllKeysFullList = Array.from(additionalDataAllKeysFullSet);
    let csvContent = "";
    let header = true;
    titlesAndHandlers.forEach(({ title, handler }) => {
      csvContent += handler.constructCsv({ additionalDataAllKeysFullList, title, header });
      header = false;
    });
    return csvContent;
  };
};
