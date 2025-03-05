import { BasePostExternalProps, IgGathrPostData, GathrPostData, AttendanceItem } from "./interfaces";

export class GlobalData { // placed in separate file to avoid cyclic imports
  static notifPressCode: string | null = null;
  static writePostFlag: "create" | "update" | "delete" | null = null; // when post created, updated, deleted, set flag to display banner alert
  static postData: IgGathrPostData | null = null; // on click post to create, set this data to read in the next view
  static isReview = false; // during ios/instagram app review, we need to expose a "test university" with gmail login so that the reviewers can access the app
  static gathrAttendancePostData: {
    gathrPostData: GathrPostData;
    attendanceItem: AttendanceItem;
  } | null = null;
};