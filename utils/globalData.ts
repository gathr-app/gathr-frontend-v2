import { Gesture } from "react-native-gesture-handler";
import { IgGathrPostData, GathrPostData, GathrPostOccurrence, RsvpMapping, OrgProps } from "./interfaces";

export class GlobalData { // placed in separate file to avoid cyclic imports
  static notifPressCode: string | null = null;
  static writePostFlag: "create" | "update" | "delete" | "attendanceRefresh" | null = null; // when post created, updated, deleted, or rsvps refrehsed, set flag to update post state at create view and potentially display banner alert
  static postData: IgGathrPostData | null = null; // on click post to create, set this data to read in the next view
  static isReview = false; // during ios/instagram app review, we need to expose a "test university" with gmail login so that the reviewers can access the app
  static gathrSummaryPostData: {
    gathrPostData: GathrPostData;
    rsvpMappings: RsvpMapping[];
  } | null = null;
  static nativeScrollGesture = Gesture.Native();
  static orgProps: OrgProps | null = null;
  static deepLinkData: Record<string, unknown> | null = null;
  // Occurrence selector modal data
  static occurrenceSelectorData: {
    occurrences: GathrPostOccurrence[];
    emphasisStartDate: number | null; // startDate of the occurrence to emphasize
    now: Date; // minimum date for the first occurrence
    onSave: (occurrences: GathrPostOccurrence[]) => void;
  } | null = null;
};